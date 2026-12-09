import mongoose from 'mongoose';

const featuredInitiativeSchema = new mongoose.Schema({
  eyebrow: { type: String, trim: true, maxlength: 100, default: 'Parivartan presents' },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  image: { type: String, trim: true, default: '' },
  imagePublicId: { type: String, trim: true, default: '' },
  targetType: { type: String, enum: ['conference', 'event', 'url'], required: true },
  targetSlug: { type: String, trim: true, default: '' },
  targetUrl: { type: String, trim: true, default: '' },
  published: { type: Boolean, default: true },
  order: { type: Number, min: 0, default: 0 },
}, { timestamps: true });

featuredInitiativeSchema.index({ published: 1, order: 1 });

export default mongoose.model('FeaturedInitiative', featuredInitiativeSchema);
