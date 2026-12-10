import assert from 'node:assert/strict';
import test from 'node:test';
import { getPagination, pageResult } from '../src/utils/pagination.js';

test('pagination applies bounded defaults and safe offsets', () => {
  assert.deepEqual(getPagination({}), { page: 1, limit: 50, skip: 0 });
  assert.deepEqual(getPagination({ page: '3', limit: '1000' }), { page: 3, limit: 100, skip: 200 });
  assert.deepEqual(getPagination({ page: '-2', limit: '0' }), { page: 1, limit: 50, skip: 0 });
  const page = getPagination({ page: String(Number.MAX_SAFE_INTEGER), limit: '100' });
  assert.ok(Number.isSafeInteger(page.skip));
});

test('pagination response includes bounded result metadata', () => {
  assert.deepEqual(pageResult(['row'], 101, { page: 2, limit: 50, skip: 50 }), {
    items: ['row'],
    total: 101,
    page: 2,
    limit: 50,
    pages: 3,
  });
});
