import mongoose from 'mongoose';

const boardMemberSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  position: { type: String, required: true, trim: true, maxlength: 120 },
  phone: { type: String, trim: true, maxlength: 40, default: '' },
  department: { type: String, trim: true, maxlength: 120, default: '' },
  socialLinks: {
    linkedin: { type: String, trim: true, maxlength: 500, default: '' },
    facebook: { type: String, trim: true, maxlength: 500, default: '' },
    instagram: { type: String, trim: true, maxlength: 500, default: '' },
  },
  responsibility: { type: String, trim: true, maxlength: 500, default: '' },
  biography: { type: String, trim: true, maxlength: 3000, default: '' },
  photo: { type: String, trim: true, default: '' },
  photoPublicId: { type: String, trim: true, default: '' },
  order: { type: Number, min: 0, default: 0 },
  published: { type: Boolean, default: true },
}, { timestamps: true });

boardMemberSchema.index({ published: 1, order: 1 });

export default mongoose.model('BoardMember', boardMemberSchema);
