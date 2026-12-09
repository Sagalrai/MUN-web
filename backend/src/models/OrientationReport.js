import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  member: { type: mongoose.Schema.Types.ObjectId, ref: 'Volunteer', required: true },
  status: { type: String, enum: ['Present', 'Absent'], required: true }
}, { _id: false });

const orientationReportSchema = new mongoose.Schema({
  conferenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conference', required: true, index: true },
  event: { type: String, required: true, trim: true },
  orientationDate: { type: Date, required: true },
  reportDate: { type: Date, index: true },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Volunteer', required: true },
  expectedMembers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Volunteer', required: true }],
  reviewStatus: { type: String, enum: ['Draft', 'Pending Review', 'Approved', 'Returned', 'Attendance Pending', 'Finalized'], default: 'Pending Review' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewedAt: Date,
  returnReason: { type: String, trim: true },
  actualAttendance: [attendanceSchema],
  finalizedAt: Date
}, { timestamps: true });

orientationReportSchema.index({ conferenceId: 1, createdAt: -1 });

export default mongoose.model('OrientationReport', orientationReportSchema);
