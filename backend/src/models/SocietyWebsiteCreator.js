import mongoose from 'mongoose';

const societyWebsiteCreatorSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'website-creator' },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  designation: { type: String, required: true, trim: true, maxlength: 120 },
  photo: { type: String, required: true, trim: true },
  photoPublicId: { type: String, trim: true, default: '' },
  memberId: { type: mongoose.Schema.Types.ObjectId, default: undefined },
  memberType: { type: String, enum: ['board', 'oc'], default: undefined },
  memberOnly: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.model('SocietyWebsiteCreator', societyWebsiteCreatorSchema);
