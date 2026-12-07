import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';

const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/reading_list';
const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
const adminPassword = process.env.ADMIN_PASSWORD;
const bcryptCost = 12;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizedEmail = typeof adminEmail === 'string' ? adminEmail.trim().toLowerCase() : '';
if (!normalizedEmail || !emailPattern.test(normalizedEmail)) {
  console.error('Error: ADMIN_EMAIL must be a valid email address.');
  process.exit(1);
}

if (typeof adminPassword !== 'string' || adminPassword.length < 8 || Buffer.byteLength(adminPassword, 'utf8') > 72) {
  console.error('Error: ADMIN_PASSWORD must be set and between 8 characters and 72 bytes.');
  process.exit(1);
}

async function seedAdmin() {
  try {
    await mongoose.connect(mongoUri);
    await User.init();

    const passwordHash = await bcrypt.hash(adminPassword, bcryptCost);

    const admin = await User.findOneAndUpdate(
      { email: normalizedEmail },
      { email: normalizedEmail, passwordHash, role: 'admin' },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

    console.log(`Admin account ready: ${admin.email} (${admin.role})`);
  } catch (err) {
    console.error('Failed to seed admin:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
