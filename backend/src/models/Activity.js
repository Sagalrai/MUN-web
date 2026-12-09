import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  category: { type: String, trim: true, maxlength: 80, default: '' },
  excerpt: { type: String, trim: true, maxlength: 500, default: '' },
  description: { type: String, trim: true, maxlength: 10000, default: '' },
  date: { type: Date },
  coverImage: { type: String, trim: true, default: '' },
  coverImagePublicId: { type: String, trim: true, default: '' },
  order: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
}, { timestamps: true });

activitySchema.index({ status: 1, order: 1, date: -1 });

export default mongoose.model('Activity', activitySchema);
