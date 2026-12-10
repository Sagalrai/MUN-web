import assert from 'node:assert/strict';
import test from 'node:test';
import Delegate from '../src/models/delegate.js';
import Volunteer from '../src/models/Volunteer.js';
import { confirmImport, previewImport } from '../src/controllers/importController.js';

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
});

const emptyFind = () => ({
  select() { return this; },
  async lean() { return []; },
});

test('CSV preview validates required fields, phone format, and duplicate emails', async () => {
  const originalFind = Delegate.find;
  Delegate.find = emptyFind;
  const res = response();
  try {
    await previewImport({
      body: { type: 'delegates' },
      file: { buffer: Buffer.from([
        'name,email,phone,school,committee,country',
        'Delegate One,one@example.com,+9779812345678,School,DISEC,Nepal',
        'Delegate Two,ONE@example.com,123,School,DISEC,Nepal',
      ].join('\n')) },
      conference: { _id: 'conference-1' },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.valid, 1);
    assert.equal(res.body.invalid, 1);
    assert.ok(res.body.rows[1].errors.includes('phone must use +977 followed by 10 digits'));
    assert.ok(res.body.rows[1].errors.includes('email is duplicated in this file'));
  } finally {
    Delegate.find = originalFind;
  }
});

test('CSV confirmation rejects invalid client-supplied rows before inserting', async () => {
  const originals = { find: Delegate.find, create: Delegate.create };
  let inserted = 0;
  Delegate.find = emptyFind;
  Delegate.create = async () => { inserted += 1; };
  const res = response();
  try {
    await confirmImport({
      body: {
        type: 'delegates',
        rows: [{ name: 'Delegate', email: 'delegate@example.com', phone: 'bad', school: 'School', committee: 'DISEC', country: 'Nepal' }],
      },
      conference: { _id: 'conference-1' },
    }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(inserted, 0);
  } finally {
    Delegate.find = originals.find;
    Delegate.create = originals.create;
  }
});

test('CSV confirmation stops sequentially and reports partial database conflicts', async () => {
  const originals = { find: Volunteer.find, create: Volunteer.create };
  const created = [];
  Volunteer.find = emptyFind;
  Volunteer.create = async (record) => {
    created.push(record);
    if (created.length === 2) {
      const error = new Error('duplicate key');
      error.code = 11000;
      throw error;
    }
    return record;
  };
  const res = response();
  const base = (email) => ({ name: 'OC Member', email, phone: '+9779812345678', school: 'School', role: 'Logistics' });
  try {
    await confirmImport({
      body: { type: 'volunteers', rows: [base('one@example.com'), base('two@example.com')] },
      conference: { _id: 'conference-1' },
    }, res);
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.imported, 1);
    assert.equal(res.body.failedRow, 3);
    assert.equal(created.length, 2);
  } finally {
    Volunteer.find = originals.find;
    Volunteer.create = originals.create;
  }
});
