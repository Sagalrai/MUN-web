import mongoose from 'mongoose';

const galleryItemSchema = new mongoose.Schema({
  image: { type: String, required: true, trim: true },
  imagePublicId: { type: String, trim: true, default: '' },
  caption: { type: String, trim: true, maxlength: 300, default: '' },
  category: { type: String, trim: true, maxlength: 100, default: '' },
  eventName: { type: String, trim: true, maxlength: 160, default: '' },
  date: { type: Date },
  order: { type: Number, min: 0, default: 0 },
  published: { type: Boolean, default: true },
}, { timestamps: true });

galleryItemSchema.index({ published: 1, category: 1, order: 1, date: -1 });

export default mongoose.model('GalleryItem', galleryItemSchema);
