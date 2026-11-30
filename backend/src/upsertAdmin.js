import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import Admin from './models/Admin.js';

dotenv.config();

const upsertAdmin = async () => {
  const email = String(process.env.SEED_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required');
  }
  if (password.length < 8) {
    throw new Error('Admin password must be at least 8 characters');
  }

  try {
    await connectDB();
    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await Admin.findOneAndUpdate(
      { email },
      {
        name: process.env.ADMIN_NAME?.trim() || email.split('@')[0],
        email,
        passwordHash,
        role: 'Super Admin',
      },
      { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
    ).select('email role');
    console.log(`Admin account updated: ${admin.email}`);
  } finally {
    await mongoose.connection.close();
  }
};

upsertAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
