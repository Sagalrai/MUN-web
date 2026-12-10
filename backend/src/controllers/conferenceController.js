import Conference from '../models/Conference.js';
import Delegate from '../models/delegate.js';
import Expense from '../models/Expense.js';
import Oc from '../models/Oc.js';
import OrientationReport from '../models/OrientationReport.js';
import Payment from '../models/Payment.js';
import Registration from '../models/Registration.js';
import Volunteer from '../models/Volunteer.js';
import { uploadImageBuffer } from '../services/cloudinary.js';

const publicFields = 'name shortName year edition tagline description logo coverImage paymentQrImage theme startDate endDate venue registrationFee registrationDeadline eligibility registrationOpen status committees contact socialLinks announcements';

const createConferenceSlug = ({ shortName, year, edition }) => {
  if (!String(shortName || '').trim() || !year || !edition) return '';
  return `${shortName}-${year}-${edition}`
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
};

const respondToConferenceSaveError = (error, res, operation) => {
  if (error?.code === 11000) {
    return res.status(409).json({ message: 'A conference already uses this web address. Change its short name, year, or edition number and try again.' });
  }
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ message: 'Some details are missing or in the wrong format. Check the required fields, dates, year, and fee.' });
  }
  console.error(`${operation} failed`, error);
  return res.status(500).json({ message: 'We could not save the conference right now. Please try again; if the problem continues, contact your site administrator.' });
};

export const listLoginConferences = async (req, res) => {
  const conferences = await Conference.find({ status: { $ne: 'draft' } })
    .sort({ year: -1, edition: -1 })
    .select('name shortName year edition status');
  res.json(conferences);
};

export const getActiveConference = async (req, res) => {
  const conference = await Conference.findOne({ status: 'active' }).sort({ year: -1, edition: -1 }).select(publicFields);
  if (!conference) return res.status(404).json({ message: 'No active conference is configured' });
  res.json({
    ...conference.toObject(),
    announcements: conference.announcements.filter((announcement) => announcement.published),
  });
};

export const listConferences = async (req, res) => {
  const conferences = await Conference.find().sort({ year: -1, edition: -1 }).lean();
  const withStats = await Promise.all(conferences.map(async (conference) => {
    const [delegates, registrations, payments] = await Promise.all([
      Delegate.countDocuments({ conferenceId: conference._id }),
      Registration.countDocuments({ conferenceId: conference._id }),
      Payment.countDocuments({ conferenceId: conference._id, status: 'success' }),
    ]);
    return { ...conference, statistics: { delegates, registrations, verifiedPayments: payments } };
  }));
  res.json(withStats);
};

export const createConference = async (req, res) => {
  try {
    const body = req.body || {};
    if (typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ message: 'Enter the conference details in the form and try again.' });
    }
    const conference = await Conference.create({
      ...body,
      slug: body.slug?.trim() || createConferenceSlug(body),
      status: body.status === 'draft' ? 'draft' : 'upcoming',
    });
    res.status(201).json(conference);
  } catch (error) {
    respondToConferenceSaveError(error, res, 'Conference creation');
  }
};

export const updateConference = async (req, res) => {
  try {
    if (['active', 'archived'].includes(req.body.status)) {
      return res.status(400).json({ message: 'Use the dedicated activation or archive action to change this status' });
    }
    if (req.body.status === 'completed') req.body.registrationOpen = false;
    const conference = await Conference.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { returnDocument: 'after', runValidators: true }
    );
    if (!conference) return res.status(404).json({ message: 'Conference not found' });
    res.json(conference);
  } catch (error) {
    respondToConferenceSaveError(error, res, 'Conference update');
  }
};

export const deleteConference = async (req, res) => {
  try {
    const conference = await Conference.findById(req.params.id);
    if (!conference) return res.status(404).json({ message: 'Conference not found' });
    if (conference.status === 'active') {
      return res.status(409).json({ message: 'Make another conference public before deleting this one.' });
    }

    const linkedRecords = await Promise.all([
      Delegate.countDocuments({ conferenceId: conference._id }),
      Registration.countDocuments({ conferenceId: conference._id }),
      Payment.countDocuments({ conferenceId: conference._id }),
      Oc.countDocuments({ conferenceId: conference._id }),
      Volunteer.countDocuments({ conferenceId: conference._id }),
      Expense.countDocuments({ conferenceId: conference._id }),
      OrientationReport.countDocuments({ conferenceId: conference._id }),
    ]);
    if (linkedRecords.some((count) => count > 0)) {
      return res.status(409).json({ message: 'This conference has saved registrations, payments, team members, or reports. Archive it instead to keep those records safe.' });
    }

    await Conference.findByIdAndDelete(conference._id);
    res.json({ message: 'Conference deleted' });
  } catch (error) {
    console.error('Conference deletion failed', error);
    res.status(500).json({ message: 'We could not delete the conference right now. Please try again or contact your site administrator.' });
  }
};

export const activateConference = async (req, res) => {
  try {
    const conference = await Conference.findById(req.params.id);
    if (!conference) return res.status(404).json({ message: 'Conference not found' });
    if (conference.status === 'archived') return res.status(409).json({ message: 'Archived conferences cannot be reactivated' });
    await Conference.updateMany({ status: 'active', _id: { $ne: conference._id } }, { $set: { status: 'upcoming' } });
    conference.status = 'active';
    await conference.save();
    res.json(conference);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const archiveConference = async (req, res) => {
  try {
    const conference = await Conference.findById(req.params.id);
    if (!conference) return res.status(404).json({ message: 'Conference not found' });
    conference.status = 'archived';
    conference.registrationOpen = false;
    await conference.save();
    res.json(conference);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const uploadConferenceAssets = async (req, res) => {
  try {
    const conference = await Conference.findById(req.params.id);
    if (!conference) return res.status(404).json({ message: 'Conference not found' });
    const uploads = [];
    if (req.files?.logo?.[0]) {
      const image = await uploadImageBuffer(req.files.logo[0].buffer, { folder: 'qrmun/conferences/logos' });
      conference.logo = image.secure_url;
      conference.logoPublicId = image.public_id;
      uploads.push('logo');
    }
    if (req.files?.coverImage?.[0]) {
      const image = await uploadImageBuffer(req.files.coverImage[0].buffer, { folder: 'qrmun/conferences/covers' });
      conference.coverImage = image.secure_url;
      conference.coverImagePublicId = image.public_id;
      uploads.push('coverImage');
    }
    if (req.files?.paymentQrImage?.[0]) {
      const image = await uploadImageBuffer(req.files.paymentQrImage[0].buffer, { folder: 'qrmun/conferences/payment-qrs' });
      conference.paymentQrImage = image.secure_url;
      conference.paymentQrImagePublicId = image.public_id;
      uploads.push('paymentQrImage');
    }
    if (!uploads.length) return res.status(400).json({ message: 'Select a logo or cover image to upload' });
    await conference.save();
    res.json({ conference, uploaded: uploads });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

export const getConferenceStatistics = async (req, res) => {
  const conference = await Conference.findById(req.params.id).select('_id');
  if (!conference) return res.status(404).json({ message: 'Conference not found' });
  const conferenceId = conference._id;
  const [totalDelegates, confirmedRegistrations, pendingRegistrations, verifiedPayments, pendingPayments,
    committeeCounts, ocs, volunteers, expenses, orientationReports] = await Promise.all([
    Delegate.countDocuments({ conferenceId }),
    Registration.countDocuments({ conferenceId, status: 'verified' }),
    Registration.countDocuments({ conferenceId, status: { $in: ['pending', 'paid'] } }),
    Payment.countDocuments({ conferenceId, status: 'success' }),
    Payment.countDocuments({ conferenceId, status: 'pending' }),
    Delegate.aggregate([{ $match: { conferenceId } }, { $group: { _id: '$committee', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Oc.find({ conferenceId }).select('ocId name email role school'),
    Volunteer.find({ conferenceId }).select('volunteerId name email role school'),
    Expense.find({ conferenceId }).select('item quantity totalCost purchaseDate submittedBy'),
    OrientationReport.find({ conferenceId }).select('event orientationDate reportDate reviewStatus submittedBy'),
  ]);
  res.json({ totalDelegates, confirmedRegistrations, pendingRegistrations, verifiedPayments, pendingPayments, committeeCounts, ocs, volunteers, expenses, orientationReports });
};

export const getPublicConference = async (req, res) => {
  if (req.conference.status === 'draft') {
    return res.status(404).json({ message: 'Conference is not publicly available' });
  }
  const record = req.conference.toObject();
  const fields = publicFields.split(' ');
  const data = Object.fromEntries(['_id', ...fields].map((field) => [field, record[field]]));
  data.announcements = (data.announcements || []).filter((announcement) => announcement.published);
  res.json(data);
};

export const getPublicConferenceBySlug = async (req, res) => {
  const conference = await Conference.findOne({ slug: req.params.slug, status: { $ne: 'draft' } }).select(publicFields);
  if (!conference) return res.status(404).json({ message: 'Conference not found' });
  const record = conference.toObject();
  const fields = publicFields.split(' ');
  const data = Object.fromEntries(['_id', ...fields].map((field) => [field, record[field]]));
  data.announcements = (data.announcements || []).filter((announcement) => announcement.published);
  res.json(data);
};
