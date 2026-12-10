import assert from 'node:assert/strict';
import test from 'node:test';
import Volunteer from '../src/models/Volunteer.js';
import { requireDelegateManagement } from '../src/middleware/auth.js';

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

const invoke = async ({ position, admin = {}, conferenceId = 'conference-1' }) => {
  const originalFindOne = Volunteer.findOne;
  let query;
  Volunteer.findOne = (filter) => {
    query = filter;
    return { select: async () => position ? { role: position } : null };
  };
  const req = {
    admin,
    conference: { _id: conferenceId },
  };
  const res = response();
  let nextCalled = false;
  try {
    await requireDelegateManagement(req, res, () => { nextCalled = true; });
    return { req, res, nextCalled, query };
  } finally {
    Volunteer.findOne = originalFindOne;
  }
};

test('main administrators retain delegate management access', async () => {
  const { res, nextCalled } = await invoke({ admin: { adminId: 'admin-1' } });
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});

test('USG of Delegate Affairs is authorized from the stored position', async () => {
  const { res, nextCalled, query } = await invoke({
    position: 'USG of Delegate Affairs',
    admin: { userType: 'oc', userId: 'volunteer-1', conferenceId: 'conference-1' },
  });
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(query, { _id: 'volunteer-1', conferenceId: 'conference-1' });
});

test('legacy Delegate Affairs assignment remains authorized', async () => {
  const { nextCalled } = await invoke({
    position: 'Delegate Affairs',
    admin: { userType: 'oc', userId: 'volunteer-1', conferenceId: 'conference-1' },
  });
  assert.equal(nextCalled, true);
});

test('other OC positions are denied even if their token claims the delegate role', async () => {
  const { res, nextCalled } = await invoke({
    position: 'Logistics',
    admin: { userType: 'oc', userId: 'volunteer-1', conferenceId: 'conference-1', role: 'USG of Delegate Affairs' },
  });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('OC delegate management remains conference-scoped', async () => {
  const { res, nextCalled } = await invoke({
    position: 'USG of Delegate Affairs',
    admin: { userType: 'oc', userId: 'volunteer-1', conferenceId: 'conference-1' },
    conferenceId: 'conference-2',
  });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});
