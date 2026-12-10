import assert from 'node:assert/strict';
import test from 'node:test';
import Activity from '../src/models/Activity.js';
import BoardMember from '../src/models/BoardMember.js';
import Conference from '../src/models/Conference.js';
import Event from '../src/models/Event.js';
import FeaturedInitiative from '../src/models/FeaturedInitiative.js';
import GalleryItem from '../src/models/GalleryItem.js';
import HistoryMilestone from '../src/models/HistoryMilestone.js';
import SocietyProfile from '../src/models/SocietyProfile.js';
import SocietyOCMember from '../src/models/SocietyOCMember.js';
import SocietyWebsiteCreator from '../src/models/SocietyWebsiteCreator.js';
import {
  createAdminResource,
  getPublicActivities,
  getPublicEvent,
  getPublicEvents,
  getPublicGallery,
  getPublicSociety,
  getAdminSocietyContent,
  uploadSocietyImage,
  updateSocietyProfile,
  updateAdminResource,
  deleteAdminResource,
} from '../src/controllers/societyController.js';

const response = () => ({
  statusCode: 200,
  body: null,
  ended: false,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; },
  end() { this.ended = true; return this; },
});

const query = (value, selected) => ({
  sort() { return this; },
  limit() { return this; },
  select(fields) { selected?.(fields); return this; },
  async lean() { return value; },
});

test('public society response filters unpublished items and returns safe profile fields', async () => {
  const originals = {
    profile: SocietyProfile.findOne,
    board: BoardMember.find,
    ocMembers: SocietyOCMember.find,
    websiteCreator: SocietyWebsiteCreator.findOne,
    history: HistoryMilestone.find,
    activities: Activity.find,
    gallery: GalleryItem.find,
    initiatives: FeaturedInitiative.find,
    activeConference: Conference.findOne,
    pastConferences: Conference.find,
  };
  const filters = {};
  const selectedFields = [];
  let boardFields = '';
  const boardMember = { _id: 'board-1', name: 'Board Lead', socialLinks: { linkedin: 'https://linkedin.example/board' } };
  const ocMember = { _id: 'oc-1', name: 'OC Lead', department: 'Logistics' };
  SocietyProfile.findOne = () => query({ name: 'Parivartan Society' }, (fields) => selectedFields.push(fields));
  BoardMember.find = (filter) => { filters.board = filter; return { ...query([boardMember]), select(fields) { boardFields = fields; return query([boardMember]); } }; };
  SocietyOCMember.find = (filter) => { filters.ocMembers = filter; return query([ocMember]); };
  SocietyWebsiteCreator.findOne = (filter) => { filters.websiteCreator = filter; return query({ memberId: 'oc-1', memberType: 'oc' }); };
  HistoryMilestone.find = (filter) => { filters.history = filter; return query([]); };
  Activity.find = (filter) => { filters.activities = filter; return query([]); };
  GalleryItem.find = (filter) => { filters.gallery = filter; return query([]); };
  FeaturedInitiative.find = (filter) => { filters.initiatives = filter; return query([]); };
  Conference.findOne = (filter) => { filters.activeConference = filter; return query(null); };
  Conference.find = (filter) => { filters.pastConferences = filter; return query([]); };
  const res = response();
  try {
    await getPublicSociety({}, res);
    assert.deepEqual(filters.board, {
      published: true,
      phone: { $exists: true, $nin: ['', null] },
      photo: { $exists: true, $nin: ['', null] },
    });
    assert.deepEqual(filters.ocMembers, { published: true });
    assert.deepEqual(filters.websiteCreator, { key: 'website-creator' });
    assert.deepEqual(filters.history, { published: true });
    assert.deepEqual(filters.activities, { status: 'published' });
    assert.deepEqual(filters.gallery, { published: true });
    assert.deepEqual(filters.initiatives, { published: true });
    assert.deepEqual(filters.activeConference, { status: 'active' });
    assert.deepEqual(filters.pastConferences, { status: { $in: ['completed', 'archived'] } });
    assert.equal(selectedFields[0].includes('password'), false);
    assert.deepEqual(res.body.profile, { name: 'Parivartan Society' });
    assert.equal(res.body.board[0].isWebsiteCreator, false);
    assert.equal(res.body.ocMembers[0].isWebsiteCreator, true);
    assert.equal(res.body.ocMembers[0].department, 'Logistics');
    assert.equal(res.body.websiteCreator, null);
    assert.match(boardFields, /\bphone\b/);
    assert.match(boardFields, /\bdepartment\b/);
    assert.match(boardFields, /\bsocialLinks\b/);
    assert.deepEqual(res.body.initiatives, []);
  } finally {
    SocietyProfile.findOne = originals.profile;
    BoardMember.find = originals.board;
    SocietyOCMember.find = originals.ocMembers;
    SocietyWebsiteCreator.findOne = originals.websiteCreator;
    HistoryMilestone.find = originals.history;
    Activity.find = originals.activities;
    GalleryItem.find = originals.gallery;
    FeaturedInitiative.find = originals.initiatives;
    Conference.findOne = originals.activeConference;
    Conference.find = originals.pastConferences;
  }
});

test('member creation saves profile fields and assigns the unique creator record', async () => {
  const originalCreate = BoardMember.create;
  const originalCreatorUpsert = SocietyWebsiteCreator.findOneAndUpdate;
  let created;
  let creatorAssignment;
  BoardMember.create = async (data) => {
    created = data;
    return { _id: 'board-creator', ...data, toObject() { return { _id: this._id, ...data }; } };
  };
  SocietyWebsiteCreator.findOneAndUpdate = async (...args) => { creatorAssignment = args; return {}; };
  const res = response();
  try {
    await createAdminResource({
      params: { resource: 'board' },
      body: {
        name: 'Board Creator',
        position: 'President',
        phone: '+977 9800000000',
        department: 'Executive',
        socialLinks: { linkedin: 'https://linkedin.example/person' },
        photo: 'https://images.example/board.jpg',
        isWebsiteCreator: true,
        order: 2,
        published: true,
      },
    }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(created.department, 'Executive');
    assert.deepEqual(created.socialLinks, {
      linkedin: 'https://linkedin.example/person',
      facebook: '',
      instagram: '',
    });
    assert.equal(creatorAssignment[0].key, 'website-creator');
    assert.equal(String(creatorAssignment[1].$set.memberId), 'board-creator');
    assert.equal(creatorAssignment[1].$set.memberType, 'board');
    assert.equal(res.body.isWebsiteCreator, true);
  } finally {
    BoardMember.create = originalCreate;
    SocietyWebsiteCreator.findOneAndUpdate = originalCreatorUpsert;
  }
});

test('admin content marks exactly the referenced member as website creator', async () => {
  const originals = {
    profile: SocietyProfile.findOne,
    board: BoardMember.find,
    ocMembers: SocietyOCMember.find,
    websiteCreator: SocietyWebsiteCreator.findOne,
    history: HistoryMilestone.find,
    activities: Activity.find,
    gallery: GalleryItem.find,
    events: Event.find,
    initiatives: FeaturedInitiative.find,
  };
  SocietyProfile.findOne = () => query({ name: 'Parivartan Society' });
  BoardMember.find = () => query([{ _id: 'board-1', name: 'Board Lead' }]);
  SocietyOCMember.find = () => query([{ _id: 'oc-1', name: 'OC Lead' }]);
  SocietyWebsiteCreator.findOne = () => query({ memberId: 'oc-1', memberType: 'oc' });
  HistoryMilestone.find = () => query([]);
  Activity.find = () => query([]);
  GalleryItem.find = () => query([]);
  Event.find = () => query([]);
  FeaturedInitiative.find = () => query([]);
  const res = response();
  try {
    await getAdminSocietyContent({}, res);
    assert.equal(res.body.board[0].isWebsiteCreator, false);
    assert.equal(res.body.ocMembers[0].isWebsiteCreator, true);
    assert.equal(res.body.websiteCreator, null);
    assert.equal(res.body.websiteCreatorAssigned, true);
  } finally {
    SocietyProfile.findOne = originals.profile;
    BoardMember.find = originals.board;
    SocietyOCMember.find = originals.ocMembers;
    SocietyWebsiteCreator.findOne = originals.websiteCreator;
    HistoryMilestone.find = originals.history;
    Activity.find = originals.activities;
    GalleryItem.find = originals.gallery;
    Event.find = originals.events;
    FeaturedInitiative.find = originals.initiatives;
  }
});

test('member social links reject non-http schemes before saving', async () => {
  const originalCreate = SocietyOCMember.create;
  let saved = false;
  SocietyOCMember.create = async () => { saved = true; return {}; };
  const res = response();
  try {
    await createAdminResource({
      params: { resource: 'oc' },
      body: {
        name: 'OC Member',
        designation: 'Coordinator',
        phone: '+977 9800000000',
        photo: 'https://images.example/oc.jpg',
        socialLinks: { instagram: 'javascript:alert(1)' },
      },
    }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(saved, false);
  } finally {
    SocietyOCMember.create = originalCreate;
  }
});

test('editing a member can transfer the singleton creator designation', async () => {
  const originalUpdate = BoardMember.findByIdAndUpdate;
  const originalCreatorUpsert = SocietyWebsiteCreator.findOneAndUpdate;
  let creatorAssignment;
  BoardMember.findByIdAndUpdate = async (id, update) => ({
    _id: id,
    ...update.$set,
    toObject() { return { _id: id, ...update.$set }; },
  });
  SocietyWebsiteCreator.findOneAndUpdate = async (...args) => { creatorAssignment = args; return {}; };
  const res = response();
  try {
    await updateAdminResource({
      params: { resource: 'board', id: 'board-2' },
      body: {
        name: 'New Creator',
        position: 'Secretary',
        phone: '+977 9800000001',
        photo: 'https://images.example/board-2.jpg',
        isWebsiteCreator: true,
      },
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(String(creatorAssignment[1].$set.memberId), 'board-2');
    assert.equal(creatorAssignment[1].$set.memberType, 'board');
    assert.equal(res.body.isWebsiteCreator, true);
  } finally {
    BoardMember.findByIdAndUpdate = originalUpdate;
    SocietyWebsiteCreator.findOneAndUpdate = originalCreatorUpsert;
  }
});

test('deleting a designated member removes its member-only creator record', async () => {
  const originalDelete = BoardMember.findByIdAndDelete;
  const originalFindOne = SocietyWebsiteCreator.findOne;
  const originalCreatorDelete = SocietyWebsiteCreator.deleteOne;
  let cleared;
  BoardMember.findByIdAndDelete = async () => ({ _id: 'board-only-creator' });
  SocietyWebsiteCreator.findOne = () => ({
    select() { return { lean: async () => ({ memberOnly: true }) }; },
  });
  SocietyWebsiteCreator.deleteOne = async (filter) => { cleared = filter; return {}; };
  const res = response();
  try {
    await deleteAdminResource({ params: { resource: 'board', id: 'board-only-creator' } }, res);
    assert.equal(res.statusCode, 204);
    assert.equal(String(cleared.memberId), 'board-only-creator');
    assert.equal(cleared.memberOnly, true);
  } finally {
    BoardMember.findByIdAndDelete = originalDelete;
    SocietyWebsiteCreator.findOne = originalFindOne;
    SocietyWebsiteCreator.deleteOne = originalCreatorDelete;
  }
});

test('OC member creation accepts public contact fields and ignores unrelated fields', async () => {
  const originalCreate = SocietyOCMember.create;
  let saved;
  SocietyOCMember.create = async (data) => { saved = data; return data; };
  const res = response();
  try {
    await createAdminResource({
      params: { resource: 'oc' },
      body: { name: 'Test OC', designation: 'Logistics Lead', phone: '+977 9800000000', photo: 'https://images.example/oc.jpg', order: 2, published: true, isAdmin: true },
    }, res);
    assert.equal(res.statusCode, 201);
    assert.deepEqual(saved, {
      name: 'Test OC',
      designation: 'Logistics Lead',
      phone: '+977 9800000000',
      photo: 'https://images.example/oc.jpg',
      order: 2,
      published: true,
    });
  } finally {
    SocietyOCMember.create = originalCreate;
  }
});

test('only one website creator profile can be created', async () => {
  const originalFindOne = SocietyWebsiteCreator.findOne;
  const originalCreate = SocietyWebsiteCreator.create;
  let saved = false;
  SocietyWebsiteCreator.findOne = () => ({ select: async () => ({ _id: 'creator-1' }) });
  SocietyWebsiteCreator.create = async () => { saved = true; return {}; };
  const res = response();
  try {
    await createAdminResource({
      params: { resource: 'websiteCreator' },
      body: { name: 'Site Creator', designation: 'Developer', photo: 'https://images.example/creator.jpg' },
    }, res);
    assert.equal(res.statusCode, 409);
    assert.equal(saved, false);
  } finally {
    SocietyWebsiteCreator.findOne = originalFindOne;
    SocietyWebsiteCreator.create = originalCreate;
  }
});

test('local society image uploads work without Cloudinary credentials', async () => {
  const keys = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'NODE_ENV'];
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  for (const key of keys.slice(0, 3)) delete process.env[key];
  process.env.NODE_ENV = 'development';
  const image = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const res = response();
  try {
    await uploadSocietyImage({
      body: { folder: 'board' },
      file: { buffer: image, mimetype: 'image/png' },
      hostname: 'localhost',
    }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(res.body.url, `data:image/png;base64,${image.toString('base64')}`);
    assert.equal(res.body.publicId, '');
  } finally {
    for (const key of keys) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  }
});

test('production society image uploads require Cloudinary credentials', async () => {
  const keys = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'NODE_ENV'];
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  for (const key of keys.slice(0, 3)) delete process.env[key];
  process.env.NODE_ENV = 'production';
  const res = response();
  try {
    await uploadSocietyImage({
      body: { folder: 'board' },
      file: { buffer: Buffer.from('small test image'), mimetype: 'image/png' },
      hostname: 'localhost',
    }, res);
    assert.equal(res.statusCode, 503);
    assert.match(res.body.message, /Configure Cloudinary/);
  } finally {
    for (const key of keys) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  }
});

test('admin resource creation drops fields outside the content allowlist', async () => {
  const originalCreate = BoardMember.create;
  let saved;
  BoardMember.create = async (data) => { saved = data; return { _id: 'board-1', ...data }; };
  const res = response();
  try {
    await createAdminResource({
      params: { resource: 'board' },
      body: { name: 'Test Member', position: 'President', phone: '+977 9800000000', photo: 'https://images.example/board.jpg', isAdmin: true, passwordHash: 'nope', _id: 'forged' },
    }, res);
    assert.equal(res.statusCode, 201);
    assert.deepEqual(saved, { name: 'Test Member', position: 'President', phone: '+977 9800000000', photo: 'https://images.example/board.jpg' });
    assert.equal(res.body.isAdmin, undefined);
  } finally {
    BoardMember.create = originalCreate;
  }
});

test('event detail endpoint only returns published or completed events', async () => {
  const originalFindOne = Event.findOne;
  let filter;
  Event.findOne = (queryFilter) => {
    filter = queryFilter;
    return { select: async () => ({ name: 'Open event', slug: 'open-event' }) };
  };
  const res = response();
  try {
    await getPublicEvent({ params: { slug: 'open-event' } }, res);
    assert.deepEqual(filter, { slug: 'open-event', status: { $in: ['published', 'completed'] } });
    assert.equal(res.body.name, 'Open event');
  } finally {
    Event.findOne = originalFindOne;
  }
});

test('public activity listing returns the full published list without the homepage preview cap', async () => {
  const originalFind = Activity.find;
  const items = [{ title: 'Recent activity' }];
  let filter;
  Activity.find = (queryFilter) => {
    filter = queryFilter;
    return {
      sort() { return this; },
      select() { return Promise.resolve(items); },
    };
  };
  const res = response();
  try {
    await getPublicActivities({}, res);
    assert.deepEqual(filter, { status: 'published' });
    assert.deepEqual(res.body, items);
  } finally {
    Activity.find = originalFind;
  }
});

test('public gallery listing scopes results to published items and optional category', async () => {
  const originalFind = GalleryItem.find;
  const items = [{ caption: 'Conference day' }];
  let filter;
  GalleryItem.find = (queryFilter) => {
    filter = queryFilter;
    return {
      sort() { return this; },
      select() { return Promise.resolve(items); },
    };
  };
  const res = response();
  try {
    await getPublicGallery({ query: { category: 'mun' } }, res);
    assert.deepEqual(filter, { published: true, category: 'mun' });
    assert.deepEqual(res.body, items);
  } finally {
    GalleryItem.find = originalFind;
  }
});

test('public event listing links conference editions to their MUN pages', async () => {
  const originalEventFind = Event.find;
  const originalConferenceFind = Conference.find;
  let conferenceFilter;
  const selectedFields = [];
  const event = { _id: 'event-1', slug: 'youth-forum', startsAt: new Date('2030-01-01'), toObject() { return { _id: this._id, slug: this.slug, startsAt: this.startsAt, category: 'workshop' }; } };
  const conference = { _id: 'conference-1', name: 'Parivartan MUN 2030', slug: 'parivartan-mun-2030', status: 'active', startDate: new Date('2030-02-01'), toObject() { return { _id: this._id, name: this.name, slug: this.slug, status: this.status, startDate: this.startDate }; } };
  const newConference = { _id: 'conference-2', name: 'Youth MUN 2031', slug: 'youth-mun-2031', status: 'upcoming', startDate: new Date('2031-02-01'), toObject() { return { _id: this._id, name: this.name, slug: this.slug, status: this.status, startDate: this.startDate }; } };
  const makeQuery = (result) => ({
    sort() { return this; },
    select(fields) { selectedFields.push(fields); return Promise.resolve(result); },
  });
  Event.find = () => makeQuery([event]);
  Conference.find = (filter) => { conferenceFilter = filter; return makeQuery([conference, newConference]); };
  const res = response();
  try {
    await getPublicEvents({}, res);
    assert.deepEqual(conferenceFilter, { status: { $in: ['upcoming', 'active', 'completed', 'archived'] } });
    assert.match(selectedFields[1], /\bname\b.*\bdescription\b.*\bstartDate\b.*\bvenue\b.*\bcoverImage\b/);
    assert.deepEqual(res.body.map((item) => item.href), ['/events/youth-forum', '/mun/parivartan-mun-2030', '/mun/youth-mun-2031']);
    assert.equal(res.body[1].category, 'mun');
    assert.equal(res.body[1].startsAt, conference.startDate);
    assert.equal(res.body[2].name, 'Youth MUN 2031');
    assert.equal(res.body[2].status, 'upcoming');
  } finally {
    Event.find = originalEventFind;
    Conference.find = originalConferenceFind;
  }
});

test('featured initiatives reject non-HTTP destinations before saving', async () => {
  const originalCreate = FeaturedInitiative.create;
  let saved = false;
  FeaturedInitiative.create = async () => { saved = true; return {}; };
  const res = response();
  try {
    await createAdminResource({
      params: { resource: 'initiatives' },
      body: { title: 'Unsafe link', targetType: 'url', targetUrl: 'javascript:alert(1)' },
    }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(saved, false);
  } finally {
    FeaturedInitiative.create = originalCreate;
  }
});

test('society profile rejects unsafe external links before persistence', async () => {
  const originalUpdate = SocietyProfile.findOneAndUpdate;
  let saved = false;
  SocietyProfile.findOneAndUpdate = async () => { saved = true; return {}; };
  const res = response();
  try {
    await updateSocietyProfile({ body: { socialLinks: { instagram: 'javascript:alert(1)' } } }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(saved, false);
  } finally {
    SocietyProfile.findOneAndUpdate = originalUpdate;
  }
});
