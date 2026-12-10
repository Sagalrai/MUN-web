import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import Conference from '../src/models/Conference.js';
import { conferenceFilter, requireConference } from '../src/middleware/conference.js';
import { requireAdmin, requireStaff } from '../src/middleware/auth.js';
import { isConferenceRegistrationOpen } from '../src/services/registrationPolicy.js';
import Expense from '../src/models/Expense.js';
import Oc from '../src/models/Oc.js';
import Registration from '../src/models/Registration.js';
import Delegate from '../src/models/delegate.js';
import Payment from '../src/models/Payment.js';
import Volunteer from '../src/models/Volunteer.js';
import OrientationReport from '../src/models/OrientationReport.js';
import { createRegistration, requestRegistrationRecovery, verifyRegistrationRecovery } from '../src/controllers/registrationController.js';
import { getPublicDelegateInConference } from '../src/controllers/delegateController.js';
import { initiatePayment, uploadPaymentProof, verifyPayment } from '../src/controllers/paymentcontroller.js';
import { validateImageBuffer } from '../src/services/cloudinary.js';
import { hashRecoveryCode } from '../src/services/registrationRecovery.js';
import { createConference, deleteConference } from '../src/controllers/conferenceController.js';

const firstConferenceId = new mongoose.Types.ObjectId();
const secondConferenceId = new mongoose.Types.ObjectId();
const documents = new Map([
  [String(firstConferenceId), { _id: firstConferenceId, status: 'active' }],
  [String(secondConferenceId), { _id: secondConferenceId, status: 'upcoming' }],
]);

test('conference creation builds an edition-specific public address when none is supplied', async () => {
  const originalCreate = Conference.create;
  let created;
  Conference.create = async (data) => {
    created = data;
    return data;
  };
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    await createConference({ body: { shortName: 'Parivartan MUN', year: '2027', edition: '2', status: 'draft' } }, response);
    assert.equal(response.statusCode, 201);
    assert.equal(created.slug, 'parivartan-mun-2027-2');
    assert.equal(created.year, '2027');
    assert.equal(created.edition, '2');
    assert.equal(created.status, 'draft');
  } finally {
    Conference.create = originalCreate;
  }
});

test('conference creation reports an existing web address as a clear conflict', async () => {
  const originalCreate = Conference.create;
  Conference.create = async () => { throw Object.assign(new Error('duplicate key'), { code: 11000 }); };
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    await createConference({ body: { shortName: 'Parivartan MUN', year: 2027, edition: 2 } }, response);
    assert.equal(response.statusCode, 409);
    assert.match(response.body.message, /Change its short name, year, or edition number/);
  } finally {
    Conference.create = originalCreate;
  }
});

test('conference deletion is blocked when it would remove linked records', async () => {
  const models = [Delegate, Registration, Payment, Oc, Volunteer, Expense, OrientationReport];
  const originals = models.map((model) => model.countDocuments);
  const originalFindById = Conference.findById;
  const originalDelete = Conference.findByIdAndDelete;
  let deleted = false;
  let registrationCount = 1;
  Conference.findById = async () => ({ _id: firstConferenceId, status: 'draft' });
  Conference.findByIdAndDelete = async () => { deleted = true; };
  models.forEach((model) => { model.countDocuments = async () => model === Registration ? registrationCount : 0; });
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    await deleteConference({ params: { id: String(firstConferenceId) } }, response);
    assert.equal(response.statusCode, 409);
    assert.match(response.body.message, /Archive it instead/);
    assert.equal(deleted, false);
    registrationCount = 0;
    response.statusCode = 200;
    await deleteConference({ params: { id: String(firstConferenceId) } }, response);
    assert.equal(response.statusCode, 200, JSON.stringify(response.body));
    assert.equal(deleted, true);
  } finally {
    Conference.findById = originalFindById;
    Conference.findByIdAndDelete = originalDelete;
    models.forEach((model, index) => { model.countDocuments = originals[index]; });
  }
});

const invokeScope = async ({ conferenceId, admin, headerId } = {}) => {
  const originalFindById = Conference.findById;
  Conference.findById = async (id) => documents.get(String(id)) || null;
  const req = {
    admin,
    query: {},
    body: conferenceId ? { conferenceId } : {},
    get: (name) => name === 'x-conference-id' ? headerId : undefined,
  };
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;
  try {
    await requireConference(req, res, (error) => {
      if (error) throw error;
      nextCalled = true;
    });
    return { req, res, nextCalled };
  } finally {
    Conference.findById = originalFindById;
  }
};

test('admin conference selection scopes queries to the selected edition', async () => {
  const { req, res, nextCalled } = await invokeScope({ headerId: String(secondConferenceId), admin: { adminId: 'admin' } });
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(conferenceFilter(req), { conferenceId: secondConferenceId });
});

test('OC cannot switch to another conference by changing the request header or body', async () => {
  const { res, nextCalled } = await invokeScope({
    conferenceId: String(secondConferenceId),
    headerId: String(secondConferenceId),
    admin: { userType: 'oc', conferenceId: String(firstConferenceId) },
  });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('OC credentials cannot access administrator-only conference management', () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;
  requireAdmin({ admin: { userType: 'oc', userId: 'oc-user' } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('registration tokens cannot read staff reports', () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  let nextCalled = false;
  requireStaff({ admin: { type: 'registration', registrationId: 'registration-id' } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('public registration conference selection ignores stale admin browser selection', async () => {
  const { req, res, nextCalled } = await invokeScope({
    conferenceId: String(secondConferenceId),
    headerId: String(firstConferenceId),
  });
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
  assert.equal(String(req.conference._id), String(secondConferenceId));
});

test('registration availability respects conference state and inclusive deadline', () => {
  const today = new Date('2026-12-09T12:00:00.000Z');
  const conference = { status: 'active', registrationOpen: true, registrationDeadline: new Date('2026-12-09T00:00:00.000Z') };
  assert.equal(isConferenceRegistrationOpen(conference, today), true);
  assert.equal(isConferenceRegistrationOpen({ ...conference, registrationDeadline: new Date('2026-12-08T00:00:00.000Z') }, today), false);
  assert.equal(isConferenceRegistrationOpen({ ...conference, status: 'completed' }, today), false);
  assert.equal(isConferenceRegistrationOpen({ ...conference, registrationOpen: false }, today), false);
});

test('new registrations persist the selected conference and its fee snapshot', async () => {
  const originalFindOne = Registration.findOne;
  const originalSave = Registration.prototype.save;
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'conference-isolation-test-secret';
  const persisted = [];
  Registration.findOne = async () => null;
  Registration.prototype.save = async function save() { persisted.push(this); return this; };
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  const baseBody = { name: 'Test Delegate', email: 'test@example.com', phone: '+9779812345678', school: 'Test School', age: 16, grade: '10' };
  try {
    await createRegistration({ body: baseBody, conference: { _id: firstConferenceId, registrationOpen: true, status: 'active', registrationFee: 2500 } }, response);
    await createRegistration({ body: { ...baseBody, email: 'test2@example.com' }, conference: { _id: secondConferenceId, registrationOpen: true, status: 'active', registrationFee: 3200 } }, response);
    assert.equal(persisted.length, 2);
    assert.equal(String(persisted[0].conferenceId), String(firstConferenceId));
    assert.equal(persisted[0].registrationFee, 2500);
    assert.equal(String(persisted[1].conferenceId), String(secondConferenceId));
    assert.equal(persisted[1].registrationFee, 3200);
    assert.equal(response.statusCode, 201);
  } finally {
    Registration.findOne = originalFindOne;
    Registration.prototype.save = originalSave;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  }
});

test('existing pending registrations cannot mint a resume token', async () => {
  const originalFindOne = Registration.findOne;
  Registration.findOne = async () => ({ _id: new mongoose.Types.ObjectId(), status: 'pending', conferenceId: firstConferenceId });
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    await createRegistration({
      body: { name: 'Test Delegate', email: 'test@example.com', phone: '+9779812345678', school: 'Test School', age: 16, grade: '10' },
      conference: { _id: firstConferenceId, registrationOpen: true, status: 'active', registrationFee: 2500 },
    }, response);
    assert.equal(response.statusCode, 409);
    assert.equal(response.body.accessToken, undefined);
  } finally {
    Registration.findOne = originalFindOne;
  }
});

test('recovery sends a one-time code without returning it or exposing registration existence', async () => {
  const originals = {
    findOne: Registration.findOne,
    findOneAndUpdate: Registration.findOneAndUpdate,
    fetch: globalThis.fetch,
    env: ['JWT_SECRET', 'RESEND_API_KEY', 'EMAIL_FROM'].map((key) => [key, process.env[key]]),
  };
  const registration = { _id: new mongoose.Types.ObjectId(), recoveryRequestedAt: null };
  let savedFields;
  let sentCode;
  Registration.findOne = () => ({ select: async () => registration });
  Registration.findOneAndUpdate = (filter, update) => ({
    select: async () => {
      assert.equal(String(filter._id), String(registration._id));
      assert.equal(filter.status, 'pending');
      savedFields = update.$set;
      return { _id: registration._id };
    },
  });
  process.env.JWT_SECRET = 'registration-recovery-test-secret';
  process.env.RESEND_API_KEY = 'test-key';
  process.env.EMAIL_FROM = 'QRMUN <test@example.com>';
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    sentCode = JSON.parse(options.body).text.match(/\b\d{6}\b/)[0];
    return { ok: true };
  };
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    await requestRegistrationRecovery({
      body: { email: 'test@example.com' },
      conference: { _id: firstConferenceId },
    }, response);
    assert.equal(response.statusCode, 202);
    assert.equal(response.body.message, 'If a pending registration matches, a recovery code has been emailed.');
    assert.equal(response.body.code, undefined);
    assert.equal(savedFields.recoveryCodeHash, hashRecoveryCode(String(registration._id), 'test@example.com', sentCode));
    assert.notEqual(savedFields.recoveryCodeHash, sentCode);
    assert.equal(savedFields.recoveryAttempts, 0);
    assert.equal(savedFields.recoveryExpiresAt.getTime() - savedFields.recoveryRequestedAt.getTime(), 10 * 60 * 1000);
  } finally {
    Registration.findOne = originals.findOne;
    Registration.findOneAndUpdate = originals.findOneAndUpdate;
    globalThis.fetch = originals.fetch;
    for (const [key, value] of originals.env) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('recovery verification consumes the code atomically and issues registration access', async () => {
  const originals = {
    findOne: Registration.findOne,
    findOneAndUpdate: Registration.findOneAndUpdate,
    env: ['JWT_SECRET'].map((key) => [key, process.env[key]]),
  };
  const registration = {
    _id: new mongoose.Types.ObjectId(),
    conferenceId: firstConferenceId,
    recoveryCodeHash: '',
  };
  process.env.JWT_SECRET = 'registration-recovery-test-secret';
  registration.recoveryCodeHash = hashRecoveryCode(String(registration._id), 'test@example.com', '123456');
  Registration.findOne = () => ({ select: async () => registration });
  Registration.findOneAndUpdate = (filter, update) => ({
    select: async () => {
      assert.equal(filter.recoveryCodeHash, registration.recoveryCodeHash);
      assert.equal(filter.recoveryAttempts.$lt, 5);
      assert.deepEqual(update.$unset, { recoveryCodeHash: 1, recoveryExpiresAt: 1 });
      return { _id: registration._id, conferenceId: firstConferenceId };
    },
  });
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    await verifyRegistrationRecovery({
      body: { email: 'test@example.com', code: '123456' },
      conference: { _id: firstConferenceId },
    }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(String(response.body.registration._id), String(registration._id));
    assert.ok(response.body.accessToken);
  } finally {
    Registration.findOne = originals.findOne;
    Registration.findOneAndUpdate = originals.findOneAndUpdate;
    for (const [key, value] of originals.env) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('uploaded image bytes must have a supported image signature', () => {
  assert.equal(validateImageBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), true);
  assert.equal(validateImageBuffer(Buffer.from('not-an-image')), false);
  assert.equal(validateImageBuffer(Buffer.from('GIF89a')), false);
});

test('manual payment proof creates a payment in the registration conference', async () => {
  const originals = {
    findOne: Registration.findOne,
    paymentFindOne: Payment.findOne,
    registrationSave: Registration.prototype.save,
    paymentSave: Payment.prototype.save,
    cloudinary: ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].map((key) => [key, process.env[key]]),
  };
  const registration = {
    _id: new mongoose.Types.ObjectId(),
    conferenceId: firstConferenceId,
    status: 'pending',
    paymentId: null,
    registrationFee: 2500,
    async save() {},
  };
  let savedPayment;
  Registration.findOne = async (query) => {
    assert.equal(String(query.conferenceId), String(firstConferenceId));
    return registration;
  };
  Payment.findOne = async () => null;
  Payment.prototype.save = async function save() { savedPayment = this; return this; };
  for (const key of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) delete process.env[key];
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    await uploadPaymentProof({
      body: { registrationId: String(registration._id), transactionId: 'MANUAL-REF-01' },
      file: { buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]), mimetype: 'image/png' },
      registrationAccess: { registrationId: String(registration._id), conferenceId: String(firstConferenceId) },
    }, response);
    assert.equal(response.statusCode, 201);
    assert.equal(String(savedPayment.conferenceId), String(firstConferenceId));
    assert.equal(String(savedPayment.registrationId), String(registration._id));
    assert.equal(savedPayment.amount, 2500);
    assert.equal(registration.status, 'paid');
  } finally {
    Registration.findOne = originals.findOne;
    Payment.findOne = originals.paymentFindOne;
    Registration.prototype.save = originals.registrationSave;
    Payment.prototype.save = originals.paymentSave;
    for (const [key, value] of originals.cloudinary) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('eSewa initiation and verification preserve registration conference ownership', async () => {
  const keys = ['ESEWA_PRODUCT_CODE', 'ESEWA_SECRET_KEY', 'FRONTEND_URL'];
  const originalEnv = keys.map((key) => [key, process.env[key]]);
  const originalRegistrationFind = Registration.findOne;
  const originalPaymentFind = Payment.findOne;
  const originalPaymentSave = Payment.prototype.save;
  const originalDelegateFind = Delegate.findOne;
  const originalDelegateSave = Delegate.prototype.save;
  const originalFetch = globalThis.fetch;
  const registration = {
    _id: new mongoose.Types.ObjectId(),
    conferenceId: firstConferenceId,
    registrationFee: 3100,
    status: 'pending',
    paymentId: null,
    async save() {},
  };
  let payment;
  Registration.findOne = async (query) => {
    assert.equal(String(query.conferenceId), String(firstConferenceId));
    return registration;
  };
  Payment.prototype.save = async function save() { payment = this; return this; };
  Payment.findOne = async (query) => {
    assert.equal(String(query.conferenceId), String(firstConferenceId));
    assert.equal(String(query.registrationId), String(registration._id));
    return payment;
  };
  Delegate.findOne = async () => null;
  Delegate.prototype.save = async function save() { this.delegateId = 'DEL-TEST'; return this; };
  process.env.ESEWA_PRODUCT_CODE = 'TEST-PRODUCT';
  process.env.ESEWA_SECRET_KEY = 'test-secret';
  process.env.FRONTEND_URL = 'https://mun.example';
  globalThis.fetch = async () => ({
    ok: true,
    async json() {
      return {
        status: 'COMPLETE',
        transaction_uuid: payment.transactionId,
        product_code: 'TEST-PRODUCT',
        total_amount: payment.amount,
      };
    },
  });
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  const registrationAccess = { registrationId: String(registration._id), conferenceId: String(firstConferenceId) };
  try {
    await initiatePayment({ body: { registrationId: String(registration._id), method: 'esewa' }, registrationAccess }, response);
    assert.equal(response.body.amount, 3100);
    assert.equal(String(payment.conferenceId), String(firstConferenceId));
    assert.equal(payment.gateway, 'esewa');
    await verifyPayment({ body: { registrationId: String(registration._id), transactionUuid: payment.transactionId }, registrationAccess }, response);
    assert.equal(response.body.status, 'verified');
    assert.equal(registration.status, 'verified');
    assert.equal(payment.status, 'success');
  } finally {
    Registration.findOne = originalRegistrationFind;
    Payment.findOne = originalPaymentFind;
    Payment.prototype.save = originalPaymentSave;
    Delegate.findOne = originalDelegateFind;
    Delegate.prototype.save = originalDelegateSave;
    globalThis.fetch = originalFetch;
    for (const [key, value] of originalEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('QR verification requires the delegate and requested conference to match', async () => {
  const originalConferenceFind = Conference.findById;
  const originalDelegateFind = Delegate.findOne;
  const seenConferenceIds = [];
  Conference.findById = (id) => ({ select: async () => ({ _id: id, name: 'Test MUN' }) });
  Delegate.findOne = (query) => {
    seenConferenceIds.push(String(query.conferenceId));
    return {
      select: async () => String(query.conferenceId) === String(firstConferenceId)
      ? {
        delegateId: 'DEL-0001',
        name: 'Delegate',
        school: 'Test School',
        country: 'Nepal',
        committee: 'DISEC',
        toObject() {
          return { delegateId: this.delegateId, name: this.name, school: this.school, country: this.country, committee: this.committee };
        },
      }
        : null,
    };
  };
  const response = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    await getPublicDelegateInConference({ params: { conferenceId: String(firstConferenceId), delegateId: 'DEL-0001' } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.conferenceName, 'Test MUN');
    await getPublicDelegateInConference({ params: { conferenceId: String(secondConferenceId), delegateId: 'DEL-0001' } }, response);
    assert.equal(response.statusCode, 404);
    assert.deepEqual(seenConferenceIds, [String(firstConferenceId), String(secondConferenceId)]);
  } finally {
    Conference.findById = originalConferenceFind;
    Delegate.findOne = originalDelegateFind;
  }
});
