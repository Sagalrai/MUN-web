import mongoose from 'mongoose';

const societyProfileSchema = new mongoose.Schema({
  key: { type: String, enum: ['parivartan'], default: 'parivartan', unique: true },
  name: { type: String, required: true, trim: true, default: 'Parivartan Society' },
  shortName: { type: String, trim: true, default: 'Parivartan' },
  tagline: { type: String, trim: true, default: '' },
  introduction: { type: String, trim: true, default: '' },
  mission: { type: String, trim: true, default: '' },
  vision: { type: String, trim: true, default: '' },
  objectives: { type: [String], default: [] },
  values: { type: [String], default: [] },
  logo: { type: String, default: '' },
  logoPublicId: { type: String, default: '' },
  heroImage: { type: String, default: '' },
  heroImagePublicId: { type: String, default: '' },
  homePhoto1: { type: String, default: '' },
  homePhoto1PublicId: { type: String, default: '' },
  homePhoto2: { type: String, default: '' },
  homePhoto2PublicId: { type: String, default: '' },
  homePhoto3: { type: String, default: '' },
  homePhoto3PublicId: { type: String, default: '' },
  contact: {
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    website: { type: String, trim: true, default: '' },
  },
  socialLinks: {
    instagram: { type: String, trim: true, default: '' },
    facebook: { type: String, trim: true, default: '' },
    linkedin: { type: String, trim: true, default: '' },
    youtube: { type: String, trim: true, default: '' },
  },
}, { timestamps: true });

export default mongoose.model('SocietyProfile', societyProfileSchema);
