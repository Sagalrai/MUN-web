import mongoose from 'mongoose';

const historyMilestoneSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  date: { type: Date },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  photo: { type: String, trim: true, default: '' },
  photoPublicId: { type: String, trim: true, default: '' },
  order: { type: Number, min: 0, default: 0 },
  published: { type: Boolean, default: true },
}, { timestamps: true });

historyMilestoneSchema.index({ published: 1, date: -1, order: 1 });

export default mongoose.model('HistoryMilestone', historyMilestoneSchema);
