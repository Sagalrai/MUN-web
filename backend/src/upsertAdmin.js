import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import { upsertAdminAccount } from './services/adminProvisioning.js';

dotenv.config();

const upsertAdmin = async () => {
  try {
    await connectDB();
    await upsertAdminAccount();
  } finally {
    await mongoose.connection.close();
  }
};

upsertAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
