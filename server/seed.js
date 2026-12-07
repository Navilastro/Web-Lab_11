import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';

const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/reading_list';
const seedPassword = process.env.SEED_PASSWORD;
const bcryptCost = 12;

if (typeof seedPassword !== 'string' || seedPassword.length < 8 || Buffer.byteLength(seedPassword, 'utf8') > 72) {
  console.error('Error: SEED_PASSWORD must be set and between 8 characters and 72 bytes.');
  process.exit(1);
}

async function seed() {
  try {
    await mongoose.connect(mongoUri);
    await Promise.all([User.init(), Author.init(), Book.init()]);

    await Book.deleteMany({});
    await Author.deleteMany({});
    await User.deleteMany({});

    const passwordHash = await bcrypt.hash(seedPassword, bcryptCost);

    const [alice, bob, admin] = await User.create([
      { email: 'alice@example.com', passwordHash, role: 'user' },
      { email: 'bob@example.com', passwordHash, role: 'user' },
      { email: 'admin@example.com', passwordHash, role: 'admin' },
    ]);

    const [leGuin, herbert, butler, chiang, ishiguro] = await Author.create([
      {
        name: 'Ursula K. Le Guin',
        country: 'USA',
        birthYear: 1929,
        bio: 'American author known for Earthsea and Hainish Cycle novels.',
      },
      {
        name: 'Frank Herbert',
        country: 'USA',
        birthYear: 1920,
        bio: 'American science fiction author best known for Dune.',
      },
      {
        name: 'Octavia E. Butler',
        country: 'USA',
        birthYear: 1947,
        bio: 'American speculative fiction writer and MacArthur Fellow.',
      },
      {
        name: 'Ted Chiang',
        country: 'USA',
        birthYear: 1967,
        bio: 'American science fiction short story writer.',
      },
      {
        name: 'Kazuo Ishiguro',
        country: 'United Kingdom',
        birthYear: 1954,
        bio: 'British novelist and Nobel Prize laureate in Literature.',
      },
    ]);

    const books = await Book.create([
      {
        title: 'A Wizard of Earthsea',
        author: leGuin._id,
        owner: alice._id,
        genre: 'Fantasy',
        status: 'finished',
        rating: 5,
        pages: 183,
        tags: ['classic', 'magic'],
        notes: 'A timeless coming-of-age fantasy story.',
      },
      {
        title: 'The Left Hand of Darkness',
        author: leGuin._id,
        owner: alice._id,
        genre: 'Science Fiction',
        status: 'finished',
        rating: 4,
        pages: 304,
        tags: ['classic', 'award-winner'],
        notes: 'Memorable winter journey across Gethen.',
      },
      {
        title: 'Dune',
        author: herbert._id,
        owner: alice._id,
        genre: 'Science Fiction',
        status: 'reading',
        rating: null,
        pages: 412,
        tags: ['epic', 'desert'],
        notes: 'Currently halfway through.',
      },
      {
        title: 'Kindred',
        author: butler._id,
        owner: alice._id,
        genre: 'Speculative Fiction',
        status: 'want-to-read',
        rating: null,
        pages: 287,
        tags: [],
        notes: '',
      },
      {
        title: 'Stories of Your Life and Others',
        author: chiang._id,
        owner: alice._id,
        genre: 'Short Stories',
        status: 'finished',
        rating: 5,
        pages: 281,
        tags: ['linguistics'],
        notes: 'Thought-provoking collection.',
      },
      {
        title: 'Dune',
        author: herbert._id,
        owner: bob._id,
        genre: 'Science Fiction',
        status: 'finished',
        rating: 4,
        pages: 412,
        tags: ['favorite', 'sci-fi'],
        notes: 'Great world-building.',
      },
      {
        title: 'Parable of the Sower',
        author: butler._id,
        owner: bob._id,
        genre: 'Speculative Fiction',
        status: 'reading',
        rating: null,
        pages: 345,
        tags: ['dystopia'],
        notes: '',
      },
      {
        title: 'Exhalation',
        author: chiang._id,
        owner: bob._id,
        genre: 'Short Stories',
        status: 'finished',
        rating: 5,
        pages: 350,
        tags: ['thoughtful', 'sci-fi'],
        notes: 'Every story hits hard.',
      },
      {
        title: 'The Tombs of Atuan',
        author: leGuin._id,
        owner: bob._id,
        genre: 'Fantasy',
        status: 'want-to-read',
        rating: null,
        pages: 163,
        tags: [],
        notes: '',
      },
    ]);

    console.log(
      `Seeded ${[alice, bob, admin].length} users, ${[leGuin, herbert, butler, chiang, ishiguro].length} authors, and ${books.length} books.`
    );
  } catch (err) {
    console.error('Failed to seed database:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seed();
