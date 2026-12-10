import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    conferenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true, index: true },
    registrationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Registration',
      required: true,
      unique: true
    },
    transactionId: { type: String, unique: true, required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'success', 'failed', 'rejected'],
      default: 'pending'
    },
    gateway: { type: String, required: true }, // e.g., 'esewa', 'manual'
    attempts: [{
      transactionId: { type: String, required: true },
      amount: { type: Number, required: true },
      status: { type: String, required: true },
      resolvedAt: { type: Date, required: true },
    }],
    createdAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

paymentSchema.index({ gateway: 1, status: 1, createdAt: -1 });
paymentSchema.index({ conferenceId: 1, status: 1, createdAt: -1 });

const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;
