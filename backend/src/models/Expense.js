import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema({
  conferenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true, index: true },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Volunteer', required: true },
  reportDate: { type: Date, index: true },
  item: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 1 },
  totalCost: { type: Number, required: true, min: 0 },
  purchaseDate: { type: Date, required: true },
  purpose: { type: String, required: true, trim: true },
  receiptPath: { type: String },
  receiptUrl: { type: String },
  receiptPublicId: { type: String },
  receiptMimeType: { type: String, required: true }
}, { timestamps: true });

expenseSchema.index({ conferenceId: 1, reportDate: -1 });

export default mongoose.model('Expense', expenseSchema);
