import mongoose from 'mongoose';

const societyOCMemberSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  designation: { type: String, required: true, trim: true, maxlength: 120 },
  phone: { type: String, required: true, trim: true, maxlength: 40 },
  photo: { type: String, required: true, trim: true },
  photoPublicId: { type: String, trim: true, default: '' },
  department: { type: String, trim: true, maxlength: 120, default: '' },
  socialLinks: {
    linkedin: { type: String, trim: true, maxlength: 500, default: '' },
    facebook: { type: String, trim: true, maxlength: 500, default: '' },
    instagram: { type: String, trim: true, maxlength: 500, default: '' },
  },
  order: { type: Number, min: 0, default: 0 },
  published: { type: Boolean, default: true },
}, { timestamps: true });

societyOCMemberSchema.index({ published: 1, order: 1, name: 1 });

export default mongoose.model('SocietyOCMember', societyOCMemberSchema);
