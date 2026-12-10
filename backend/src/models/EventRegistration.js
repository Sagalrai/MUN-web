import mongoose from 'mongoose';

const eventRegistrationSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
}, { timestamps: true });

eventRegistrationSchema.index({ eventId: 1, email: 1 }, { unique: true });

export default mongoose.model('EventRegistration', eventRegistrationSchema);
