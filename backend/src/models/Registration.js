import mongoose from 'mongoose';

const registrationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true, match: /^\+977\d{10}$/ },
    school: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 8, max: 100 },
    grade: { type: String, required: true, trim: true },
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
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' }
  },
  { timestamps: true }
);

registrationSchema.index({ status: 1, createdAt: -1 });

const Registration = mongoose.model('Registration', registrationSchema);
export default Registration;
