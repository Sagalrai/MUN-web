import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import Conference from './models/Conference.js';
import Delegate from './models/delegate.js';
import Expense from './models/Expense.js';
import Oc from './models/Oc.js';
import OrientationReport from './models/OrientationReport.js';
import Payment from './models/Payment.js';
import Registration from './models/Registration.js';
import Volunteer from './models/Volunteer.js';
import { initialConference } from './services/defaultConference.js';

dotenv.config();

const conferenceModels = [
  ['Delegate', Delegate],
  ['Registration', Registration],
  ['Payment', Payment],
  ['Volunteer', Volunteer],
  ['OC', Oc],
  ['OrientationReport', OrientationReport],
  ['Expense', Expense],
];

const dropLegacyEmailIndexes = async () => {
  for (const [name, Model] of [['Delegate', Delegate], ['Registration', Registration], ['Volunteer', Volunteer]]) {
    const indexes = await Model.collection.listIndexes().toArray();
    for (const index of indexes) {
      const keys = Object.keys(index.key || {});
      if (index.unique && keys.length === 1 && keys[0] === 'email') {
        await Model.collection.dropIndex(index.name);
        console.log(`Dropped legacy global email index on ${name}`);
      }
    }
  }
};

const migrate = async () => {
  await connectDB();
  const conference = await Conference.findOneAndUpdate(
    { slug: initialConference.slug },
    { $setOnInsert: initialConference },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  const conferenceId = conference._id;
  const manualReview = [];

  for (const [name, Model] of conferenceModels) {
    if (name === 'Payment') continue;
    const result = await Model.updateMany(
      { conferenceId: { $exists: false } },
      { $set: { conferenceId, ...(name === 'Registration' ? { registrationFee: initialConference.registrationFee } : {}) } },
    );
    if (result.modifiedCount) console.log(`Associated ${result.modifiedCount} ${name} record(s) with ${conference.slug}`);
  }
  await Registration.updateMany(
    { registrationFee: { $exists: false } },
    { $set: { registrationFee: initialConference.registrationFee } },
  );

  const unassignedPayments = await Payment.find({ conferenceId: { $exists: false } }).select('_id registrationId');
  for (const payment of unassignedPayments) {
    const registration = await Registration.findById(payment.registrationId).select('conferenceId');
    const paymentConferenceId = registration?.conferenceId || conferenceId;
    await Payment.updateOne({ _id: payment._id, conferenceId: { $exists: false } }, { $set: { conferenceId: paymentConferenceId } });
    if (!registration) manualReview.push({ model: 'Payment', id: String(payment._id), issue: 'Registration reference is missing; assigned to initial conference for review' });
  }

  const conferences = await Conference.find().select('_id').lean();
  const validIds = conferences.map(({ _id }) => _id);
  for (const [name, Model] of conferenceModels) {
    const invalid = await Model.find({ conferenceId: { $nin: validIds } }).select('_id conferenceId').lean();
    for (const record of invalid) {
      manualReview.push({
        model: name,
        id: String(record._id),
        conferenceId: record.conferenceId ? String(record.conferenceId) : null,
        issue: record.conferenceId ? 'References a conference that does not exist' : 'Missing conference reference',
      });
    }
  }

  for (const payment of await Payment.find().select('_id registrationId conferenceId').lean()) {
    const registration = await Registration.findById(payment.registrationId).select('conferenceId').lean();
    if (registration && String(registration.conferenceId) !== String(payment.conferenceId)) {
      manualReview.push({ model: 'Payment', id: String(payment._id), issue: 'Payment conference does not match its registration conference' });
    }
  }

  for (const expense of await Expense.find().select('_id submittedBy conferenceId').lean()) {
    const submitter = await Volunteer.findOne({ _id: expense.submittedBy, conferenceId: expense.conferenceId }).select('_id').lean();
    if (!submitter) {
      manualReview.push({ model: 'Expense', id: String(expense._id), issue: 'Submitting volunteer is missing or belongs to a different conference' });
    }
  }

  for (const report of await OrientationReport.find().select('_id conferenceId submittedBy expectedMembers actualAttendance.member').lean()) {
    const volunteerIds = [...new Set([
      String(report.submittedBy),
      ...(report.expectedMembers || []).map(String),
      ...(report.actualAttendance || []).map(({ member }) => String(member)),
    ])];
    const validVolunteers = await Volunteer.find({ _id: { $in: volunteerIds }, conferenceId: report.conferenceId }).distinct('_id');
    const validIds = new Set(validVolunteers.map(String));
    const missingIds = volunteerIds.filter((id) => !validIds.has(id));
    if (missingIds.length) {
      manualReview.push({ model: 'OrientationReport', id: String(report._id), issue: `Submitting/expected/attendance volunteer reference(s) missing or cross-conference: ${missingIds.join(', ')}` });
    }
  }

  await dropLegacyEmailIndexes();
  for (const [, Model] of conferenceModels) await Model.createIndexes();

  console.log(`Conference migration complete. Initial conference: ${conference.name} (${conference._id})`);
  if (manualReview.length) {
    console.error(`MANUAL REVIEW REQUIRED (${manualReview.length} record(s)):`);
    console.error(JSON.stringify(manualReview, null, 2));
    process.exitCode = 2;
  } else {
    console.log('All conference references validated; no records require manual review.');
  }
};

migrate()
  .catch((error) => {
    console.error('Conference migration failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close();
  });
