import mongoose from 'mongoose';

const committeeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  agenda: { type: String, trim: true, default: '' },
}, { _id: false });

const announcementSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true, trim: true },
  publishedAt: { type: Date, default: Date.now },
  published: { type: Boolean, default: true },
}, { _id: true });

const conferenceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  shortName: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  year: { type: Number, required: true, min: 1900, max: 9999 },
  edition: { type: Number, required: true, min: 1 },
  tagline: { type: String, trim: true, default: '' },
  description: { type: String, trim: true, default: '' },
  logo: { type: String, default: '' },
  logoPublicId: { type: String, default: '' },
  coverImage: { type: String, default: '' },
  coverImagePublicId: { type: String, default: '' },
  paymentQrImage: { type: String, default: '' },
  paymentQrImagePublicId: { type: String, default: '' },
  theme: {
    primary: { type: String, default: '#25231f' },
    accent: { type: String, default: '#b28a52' },
    background: { type: String, default: '#fbfaf6' },
    text: { type: String, default: '#25231f' },
  },
  startDate: Date,
  endDate: Date,
  venue: { type: String, trim: true, default: '' },
  registrationFee: { type: Number, min: 0, default: 2999 },
  registrationDeadline: Date,
  eligibility: { type: String, trim: true, default: '' },
  registrationOpen: { type: Boolean, default: false },
  status: { type: String, enum: ['draft', 'upcoming', 'active', 'completed', 'archived'], default: 'draft', index: true },
  committees: { type: [committeeSchema], default: [] },
  contact: {
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    website: { type: String, trim: true, default: '' },
  },
  socialLinks: {
    instagram: { type: String, trim: true, default: '' },
    facebook: { type: String, trim: true, default: '' },
    linkedin: { type: String, trim: true, default: '' },
    website: { type: String, trim: true, default: '' },
  },
  announcements: { type: [announcementSchema], default: [] },
}, { timestamps: true });

conferenceSchema.index({ year: -1, edition: -1 });

export default mongoose.model('Conference', conferenceSchema);
