import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';
import { requireAuth } from './middleware/auth.js';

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

app.use(requestLogger);
app.use(
  cors({
    origin: clientOrigin,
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
