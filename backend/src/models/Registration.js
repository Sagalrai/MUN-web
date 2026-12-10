import mongoose from 'mongoose';

const registrationSchema = new mongoose.Schema(
  {
    conferenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true, match: /^\+977\d{10}$/ },
    school: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 8, max: 100 },
    grade: { type: String, required: true, trim: true },
    registrationFee: { type: Number, min: 0, default: 2999 },
    status: {
      type: String,
      enum: ['pending', 'paid', 'verified', 'failed', 'rejected'],
      default: 'pending'
    },
    paymentMethod: {
      type: String,
      enum: ['esewa', 'manual', 'none'],
      default: 'none'
    },
    paymentProof: { type: String },
    paymentProofPublicId: { type: String },
    paymentProofData: { type: Buffer, select: false },
    paymentProofContentType: { type: String },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
    recoveryCodeHash: { type: String, select: false },
    recoveryExpiresAt: { type: Date, select: false },
    recoveryRequestedAt: { type: Date, select: false },
    recoveryAttempts: { type: Number, default: 0, select: false }
  },
  { timestamps: true }
);

registrationSchema.index({ status: 1, createdAt: -1 });
registrationSchema.index({ conferenceId: 1, email: 1 }, { unique: true });
registrationSchema.index({ conferenceId: 1, status: 1, createdAt: -1 });

const Registration = mongoose.model('Registration', registrationSchema);
export default Registration;
