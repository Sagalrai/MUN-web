import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import { upsertAdminAccount } from './services/adminProvisioning.js';

dotenv.config();

const seed = async () => {
  try {
    await connectDB();
    await upsertAdminAccount();
    console.log('Admin account is ready; conference records were not modified.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seed();