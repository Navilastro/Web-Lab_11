import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';
import { requireAuth, requireRole } from './middleware/auth.js';

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32) {
  console.error('Error: JWT_SECRET must be set and at least 32 characters long.');
  process.exit(1);
}

const port = Number(process.env.PORT) || 3001;
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/reading_list';
const clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '1h';
const bcryptCost = 12;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let dummyPasswordHash = '';

const app = express();

function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`);
  });
  next();
}

function validateId(req, res, next) {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid id format' });
  }
  return next();
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return tags
      .filter((tag) => typeof tag === 'string')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  return undefined;
}

function pickAllowedBookUpdates(body) {
  const allowed = {};
  const source = body && typeof body === 'object' ? body : {};

  if ('title' in source) allowed.title = source.title;
  if ('author' in source) allowed.author = source.author;
  if ('genre' in source) allowed.genre = source.genre;
  if ('status' in source) allowed.status = source.status;
  if ('rating' in source) allowed.rating = source.rating === '' ? null : source.rating;
  if ('pages' in source) allowed.pages = source.pages === '' ? null : source.pages;
  if ('notes' in source) allowed.notes = source.notes;
  if ('tags' in source) {
    const normalized = normalizeTags(source.tags);
    if (normalized !== undefined) {
      allowed.tags = normalized;
    }
  }

  return allowed;
}

function pickAllowedAuthorUpdates(body) {
  const allowed = {};
  const source = body && typeof body === 'object' ? body : {};

  if ('name' in source) allowed.name = source.name;
  if ('country' in source) allowed.country = source.country;
  if ('birthYear' in source) {
    allowed.birthYear = source.birthYear === '' ? null : source.birthYear;
  }
  if ('bio' in source) allowed.bio = source.bio;

  return allowed;
}

async function ensureAuthorExists(authorId) {
  if (typeof authorId !== 'string' || !mongoose.Types.ObjectId.isValid(authorId)) {
    return { valid: false, status: 400, message: 'Valid author id is required' };
  }
  const author = await Author.findById(authorId);
  if (!author) {
    return { valid: false, status: 400, message: 'Referenced author does not exist' };
  }
  return { valid: true };
}

app.use(requestLogger);
app.use(
  cors({
    origin: clientOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json());

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password must be strings' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !emailPattern.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }

    if (Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({ error: 'Password must be at most 72 bytes long' });
    }

    const passwordHash = await bcrypt.hash(password, bcryptCost);
    const user = await User.create({
      email: normalizedEmail,
      passwordHash,
    });

    return res.status(201).json(user);
  } catch (err) {
    return next(err);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    const hashToCompare = user ? user.passwordHash : dummyPasswordHash;
    const matches = await bcrypt.compare(password, hashToCompare);

    if (!user || !matches) {
      return res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { sub: user.id, role: user.role },
      jwtSecret,
      { algorithm: 'HS256', expiresIn: jwtExpiresIn }
    );

    return res.status(200).json({ token, user });
  } catch (err) {
    return next(err);
  }
});

app.get('/api/me', requireAuth, (req, res) => {
  return res.status(200).json(req.user);
});

app.use('/api/authors', requireAuth);
app.use('/api/books', requireAuth);
app.use('/api/stats', requireAuth);

app.get('/api/authors', async (_req, res, next) => {
  try {
    const authors = await Author.find().sort({ name: 1 });
    return res.status(200).json(authors);
  } catch (err) {
    return next(err);
  }
});

app.get('/api/authors/:id', validateId, async (req, res, next) => {
  try {
    const author = await Author.findById(req.params.id);
    if (!author) {
      return res.status(404).json({ error: 'Author not found' });
    }
    return res.status(200).json(author);
  } catch (err) {
    return next(err);
  }
});

app.post('/api/authors', async (req, res, next) => {
  try {
    const updates = pickAllowedAuthorUpdates(req.body);
    const author = await Author.create(updates);
    return res.status(201).json(author);
  } catch (err) {
    return next(err);
  }
});

app.patch('/api/authors/:id', requireRole('admin'), validateId, async (req, res, next) => {
  try {
    const updates = pickAllowedAuthorUpdates(req.body);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid author fields provided for update' });
    }

    const author = await Author.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!author) {
      return res.status(404).json({ error: 'Author not found' });
    }
    return res.status(200).json(author);
  } catch (err) {
    return next(err);
  }
});

app.delete('/api/authors/:id', requireRole('admin'), validateId, async (req, res, next) => {
  try {
    const author = await Author.findById(req.params.id);
    if (!author) {
      return res.status(404).json({ error: 'Author not found' });
    }

    const hasBooks = await Book.exists({ author: req.params.id });
    if (hasBooks) {
      return res.status(409).json({ error: 'Cannot delete author who still has books' });
    }

    await Author.deleteOne({ _id: req.params.id });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

app.get('/api/books', async (req, res, next) => {
  try {
    const filter = { owner: req.user._id };

    if (typeof req.query.genre === 'string' && req.query.genre.trim()) {
      filter.genre = req.query.genre.trim();
    }
    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }
    if (typeof req.query.tag === 'string' && req.query.tag.trim()) {
      filter.tags = req.query.tag.trim();
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const escaped = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.title = new RegExp(escaped, 'i');
    }

    const books = await Book.find(filter).populate('author').sort({ createdAt: -1 });
    return res.status(200).json(books);
  } catch (err) {
    return next(err);
  }
});

app.get('/api/books/:id', validateId, async (req, res, next) => {
  try {
    const book = await Book.findOne({ _id: req.params.id, owner: req.user._id }).populate('author');
    if (!book) {
      return res.status(404).json({ error: 'Book not found' });
    }
    return res.status(200).json(book);
  } catch (err) {
    return next(err);
  }
});

app.post('/api/books', async (req, res, next) => {
  try {
    const fields = pickAllowedBookUpdates(req.body);
    const authorCheck = await ensureAuthorExists(fields.author);
    if (!authorCheck.valid) {
      return res.status(authorCheck.status).json({ error: authorCheck.message });
    }

    const created = await Book.create({
      ...fields,
      owner: req.user._id,
    });
    await created.populate('author');
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

app.put('/api/books/:id', validateId, async (req, res, next) => {
  try {
    const fields = pickAllowedBookUpdates(req.body);
    const authorCheck = await ensureAuthorExists(fields.author);
    if (!authorCheck.valid) {
      return res.status(authorCheck.status).json({ error: authorCheck.message });
    }

    const replacement = {
      title: fields.title,
      author: fields.author,
      genre: fields.genre,
      status: fields.status ?? 'want-to-read',
      rating: fields.rating ?? null,
      pages: fields.pages ?? null,
      tags: fields.tags ?? [],
      notes: fields.notes ?? '',
    };

    const updated = await Book.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      replacement,
      { returnDocument: 'after', runValidators: true }
    ).populate('author');

    if (!updated) {
      return res.status(404).json({ error: 'Book not found' });
    }
    return res.status(200).json(updated);
  } catch (err) {
    return next(err);
  }
});

app.patch('/api/books/:id', validateId, async (req, res, next) => {
  try {
    const updates = pickAllowedBookUpdates(req.body);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid book fields provided for update' });
    }

    if ('author' in updates) {
      const authorCheck = await ensureAuthorExists(updates.author);
      if (!authorCheck.valid) {
        return res.status(authorCheck.status).json({ error: authorCheck.message });
      }
    }

    const updated = await Book.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      updates,
      { returnDocument: 'after', runValidators: true }
    ).populate('author');

    if (!updated) {
      return res.status(404).json({ error: 'Book not found' });
    }
    return res.status(200).json(updated);
  } catch (err) {
    return next(err);
  }
});

app.delete('/api/books/:id', validateId, async (req, res, next) => {
  try {
    const deleted = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!deleted) {
      return res.status(404).json({ error: 'Book not found' });
    }
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

app.get('/api/stats', async (req, res, next) => {
  try {
    const books = await Book.find({ owner: req.user._id });
    const byStatus = {
      'want-to-read': 0,
      reading: 0,
      finished: 0,
    };
    const byGenre = {};
    let ratedBooks = 0;
    let ratingSum = 0;

    for (const book of books) {
      if (book.status in byStatus) {
        byStatus[book.status] += 1;
      }
      if (book.genre) {
        byGenre[book.genre] = (byGenre[book.genre] || 0) + 1;
      }
      if (typeof book.rating === 'number') {
        ratedBooks += 1;
        ratingSum += book.rating;
      }
    }

    const averageRating = ratedBooks > 0 ? Number((ratingSum / ratedBooks).toFixed(2)) : null;

    return res.status(200).json({
      totalBooks: books.length,
      byStatus,
      byGenre,
      ratedBooks,
      averageRating,
    });
  } catch (err) {
    return next(err);
  }
});

app.use('/api', (_req, res) => {
  return res.status(404).json({ error: 'API route not found' });
});

app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }

  if (err?.name === 'ValidationError') {
    const firstMessage = Object.values(err.errors)[0]?.message || 'Validation failed';
    return res.status(400).json({ error: firstMessage });
  }

  if (err?.code === 11000) {
    if (err.keyPattern?.email) {
      return res.status(409).json({ error: 'Email is already registered' });
    }
    if (err.keyPattern?.name) {
      return res.status(409).json({ error: 'Author already exists' });
    }
    if (err.keyPattern?.owner && err.keyPattern?.title) {
      return res.status(409).json({ error: 'You already have this book in your reading list' });
    }
    return res.status(409).json({ error: 'Duplicate resource already exists' });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid id format' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
});

async function start() {
  try {
    dummyPasswordHash = await bcrypt.hash('dummy-password-for-timing-check', bcryptCost);
    await mongoose.connect(mongoUri);
    await Promise.all([User.init(), Author.init(), Book.init()]);
    app.listen(port, () => {
      console.log(`Server listening on http://localhost:${port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

export { validateId };

start();
