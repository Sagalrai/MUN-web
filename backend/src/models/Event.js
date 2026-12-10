import mongoose from 'mongoose';

const eventImageSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true },
  publicId: { type: String, trim: true, default: '' },
  caption: { type: String, trim: true, maxlength: 300, default: '' },
}, { _id: true });

const eventSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  category: {
    type: String,
    required: true,
    enum: ['workshop', 'debate', 'youth-summit', 'leadership-program', 'other'],
  },
  edition: { type: String, trim: true, maxlength: 80, default: '' },
  year: { type: Number, min: 1900, max: 9999 },
  description: { type: String, trim: true, maxlength: 10000, default: '' },
  highlights: { type: [String], default: [] },
  activities: { type: String, trim: true, maxlength: 5000, default: '' },
  paymentInstructions: { type: String, trim: true, maxlength: 3000, default: '' },
  startsAt: Date,
  endsAt: Date,
  registrationOpensAt: Date,
  registrationClosesAt: Date,
  venue: { type: String, trim: true, maxlength: 200, default: '' },
  location: { type: String, trim: true, maxlength: 200, default: '' },
  registrationFee: { type: Number, min: 0 },
  registrationType: { type: String, enum: ['paid', 'free_entry', 'free_registration'], default: 'paid' },
  registrationAvailability: { type: String, enum: ['open', 'closed', 'not_required'], default: 'open' },
  coverImage: { type: String, trim: true, default: '' },
  coverImagePublicId: { type: String, trim: true, default: '' },
  gallery: { type: [eventImageSchema], default: [] },
  status: { type: String, enum: ['draft', 'published', 'completed', 'cancelled'], default: 'draft', index: true },
  featured: { type: Boolean, default: false },
  registrationUrl: { type: String, trim: true, default: '' },
  contact: {
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
  },
  order: { type: Number, min: 0, default: 0 },
}, { timestamps: true });

eventSchema.index({ status: 1, featured: -1, order: 1, startsAt: 1 });

export default mongoose.model('Event', eventSchema);
