import Activity from '../models/Activity.js';
import BoardMember from '../models/BoardMember.js';
import Conference from '../models/Conference.js';
import Event from '../models/Event.js';
import EventRegistration from '../models/EventRegistration.js';
import FeaturedInitiative from '../models/FeaturedInitiative.js';
import GalleryItem from '../models/GalleryItem.js';
import HistoryMilestone from '../models/HistoryMilestone.js';
import SocietyProfile from '../models/SocietyProfile.js';
import SocietyOCMember from '../models/SocietyOCMember.js';
import SocietyWebsiteCreator from '../models/SocietyWebsiteCreator.js';
import { uploadImageBuffer, validateImageBuffer } from '../services/cloudinary.js';

const publicProfileFields = 'name shortName tagline introduction mission vision objectives values logo heroImage homePhoto1 homePhoto2 homePhoto3 contact socialLinks';
const publicConferenceFields = 'name shortName slug year edition tagline description logo coverImage startDate endDate venue registrationFee registrationDeadline eligibility registrationOpen status committees contact socialLinks';
const adminModels = {
  board: BoardMember,
  oc: SocietyOCMember,
  websiteCreator: SocietyWebsiteCreator,
  history: HistoryMilestone,
  activities: Activity,
  gallery: GalleryItem,
  events: Event,
  initiatives: FeaturedInitiative,
};
const editableProfileFields = [
  'name', 'shortName', 'tagline', 'introduction', 'mission', 'vision', 'objectives', 'values',
  'logo', 'logoPublicId', 'heroImage', 'heroImagePublicId',
  'homePhoto1', 'homePhoto1PublicId', 'homePhoto2', 'homePhoto2PublicId', 'homePhoto3', 'homePhoto3PublicId', 'contact', 'socialLinks',
];
const editableFields = {
  board: ['name', 'position', 'phone', 'department', 'socialLinks', 'responsibility', 'biography', 'photo', 'photoPublicId', 'order', 'published'],
  oc: ['name', 'designation', 'phone', 'department', 'socialLinks', 'photo', 'photoPublicId', 'order', 'published'],
  websiteCreator: ['name', 'designation', 'photo', 'photoPublicId'],
  history: ['title', 'date', 'description', 'photo', 'photoPublicId', 'order', 'published'],
  activities: ['title', 'slug', 'category', 'excerpt', 'description', 'date', 'coverImage', 'coverImagePublicId', 'order', 'status'],
  gallery: ['image', 'imagePublicId', 'caption', 'category', 'eventName', 'date', 'order', 'published'],
  events: [
    'name', 'slug', 'category', 'edition', 'year', 'description', 'startsAt', 'endsAt',
    'registrationOpensAt', 'registrationClosesAt', 'venue', 'location', 'registrationFee',
    'registrationType', 'registrationAvailability', 'paymentInstructions', 'highlights', 'activities',
    'coverImage', 'coverImagePublicId', 'gallery', 'status', 'featured', 'registrationUrl', 'contact', 'order',
  ],
  initiatives: ['eyebrow', 'title', 'description', 'image', 'imagePublicId', 'targetType', 'targetSlug', 'targetUrl', 'published', 'order'],
};
const imageFolders = {
  society: 'parivartan/society',
  board: 'parivartan/board',
  oc: 'parivartan/oc',
  websiteCreator: 'parivartan/website-creator',
  history: 'parivartan/history',
  activities: 'parivartan/activities',
  gallery: 'parivartan/gallery',
  events: 'parivartan/events',
  initiatives: 'parivartan/initiatives',
};

const pick = (source, fields) => Object.fromEntries(
  fields.filter((field) => Object.hasOwn(source || {}, field)).map((field) => [field, source[field]]),
);
const plainRecord = (record) => (typeof record?.toObject === 'function' ? record.toObject() : record);

const reportError = (res, error) => {
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  if (error?.code === 11000) return res.status(409).json({ message: 'A record with that value already exists' });
  console.error(error);
  return res.status(500).json({ message: 'Unable to save society content' });
};

const safeHttpUrl = (value) => {
  if (!value) return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};
const safeRegistrationUrl = (value) => !value || (typeof value === 'string' && ((value.startsWith('/') && !value.startsWith('//')) || safeHttpUrl(value)));
const validateEventRegistration = (data, { requirePaidFee = false } = {}) => {
  const type = data.registrationType || 'paid';
  const availability = data.registrationAvailability || 'open';
  if (!['paid', 'free_entry', 'free_registration'].includes(type)) return 'Choose a valid registration type';
  if (!['open', 'closed', 'not_required'].includes(availability)) return 'Choose a valid registration availability';
  if (type === 'paid' && ((requirePaidFee && (data.registrationFee === undefined || data.registrationFee === '' || Number(data.registrationFee) <= 0))
    || (data.registrationFee !== undefined && (!Number.isFinite(Number(data.registrationFee)) || Number(data.registrationFee) < 0)))) {
    return 'Paid registration requires a fee greater than zero';
  }
  if (type !== 'paid' && Number(data.registrationFee || 0) !== 0) return 'Free event registration cannot have a fee';
  if (type === 'free_entry' && availability !== 'not_required') return 'Free entry events must not require registration';
  if (type === 'free_registration' && availability === 'not_required') return 'Use free entry when attendees do not need to register';
  if (type === 'paid' && availability === 'not_required') return 'Use free entry when registration is not required';
  return null;
};
const validateProfileLinks = (data) => {
  const links = [
    data.contact?.website,
    ...Object.values(data.socialLinks || {}),
  ];
  return links.every(safeHttpUrl) ? null : 'Website and social links must use http or https';
};
const validateMemberLinks = (data) => {
  if (!Object.hasOwn(data, 'socialLinks')) return null;
  if (!data.socialLinks || typeof data.socialLinks !== 'object' || Array.isArray(data.socialLinks)) {
    return 'Member social links must be provided as a link object';
  }
  const socialLinks = {};
  for (const platform of ['linkedin', 'facebook', 'instagram']) {
    const url = data.socialLinks[platform] || '';
    if (!safeHttpUrl(url)) return 'Member social links must use http or https';
    socialLinks[platform] = url;
  }
  data.socialLinks = socialLinks;
  return null;
};
const validateInitiative = async (data) => {
  if (data.targetType === 'conference') {
    if (!data.targetSlug) return 'Choose a conference edition';
    const conference = await Conference.findOne({ slug: data.targetSlug, status: { $ne: 'draft' } }).select('_id');
    return conference ? null : 'Choose a published conference edition';
  }
  if (data.targetType === 'event') {
    if (!data.targetSlug) return 'Choose an event';
    const event = await Event.findOne({ slug: data.targetSlug, status: 'published' }).select('_id');
    return event ? null : 'Choose a published event';
  }
  if (data.targetType === 'url' && !data.targetUrl) return 'Enter a destination URL';
  if (data.targetType === 'url' && !safeHttpUrl(data.targetUrl)) return 'Initiative links must use http or https';
  return null;
};

const setWebsiteCreatorMember = async (memberType, member, designated) => {
  if (!designated) {
    await clearWebsiteCreatorMember(memberType, member);
    return;
  }
  await SocietyWebsiteCreator.findOneAndUpdate(
    { key: 'website-creator' },
    {
      $set: { memberId: member._id, memberType },
      $setOnInsert: {
        key: 'website-creator',
        name: member.name,
        designation: member.position || member.designation,
        photo: member.photo,
        photoPublicId: member.photoPublicId || '',
        memberOnly: true,
      },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
};

const clearWebsiteCreatorMember = async (memberType, member) => {
  const filter = { key: 'website-creator', memberId: member._id, memberType };
  const creatorConfig = await SocietyWebsiteCreator.findOne(filter).select('memberOnly').lean();
  if (!creatorConfig) return;
  if (creatorConfig.memberOnly) {
    await SocietyWebsiteCreator.deleteOne({ ...filter, memberOnly: true });
    return;
  }
  await SocietyWebsiteCreator.updateOne(filter, { $unset: { memberId: 1, memberType: 1 } });
};

const isWebsiteCreatorMember = (member, memberType, creatorConfig) => (
  String(creatorConfig?.memberId || '') === String(member._id)
  && creatorConfig?.memberType === memberType
);

export const getPublicSociety = async (req, res) => {
  const [profile, board, ocMembers, websiteCreator, history, activities, gallery, initiatives, activeConference, pastConferences] = await Promise.all([
    SocietyProfile.findOne({ key: 'parivartan' }).select(publicProfileFields).lean(),
    BoardMember.find({
      published: true,
      phone: { $exists: true, $nin: ['', null] },
      photo: { $exists: true, $nin: ['', null] },
    }).sort({ order: 1, name: 1 }).select('name position phone department socialLinks responsibility biography photo order').lean(),
    SocietyOCMember.find({ published: true }).sort({ order: 1, name: 1 }).select('name designation phone department socialLinks photo order').lean(),
    SocietyWebsiteCreator.findOne({ key: 'website-creator' }).select('name designation photo memberId memberType').lean(),
    HistoryMilestone.find({ published: true }).sort({ date: 1, order: 1 }).select('title date description photo order').lean(),
    Activity.find({ status: 'published' }).sort({ order: 1, date: -1 }).limit(6).select('title slug category excerpt date coverImage order').lean(),
    GalleryItem.find({ published: true }).sort({ order: 1, date: -1 }).limit(12).select('image caption category eventName date order').lean(),
    FeaturedInitiative.find({ published: true }).sort({ order: 1, createdAt: 1 }).select('eyebrow title description image targetType targetSlug targetUrl order').lean(),
    Conference.findOne({ status: 'active' }).sort({ year: -1, edition: -1 }).select(publicConferenceFields).lean(),
    Conference.find({ status: { $in: ['completed', 'archived'] } }).sort({ year: -1, edition: -1 }).select('name shortName slug year edition tagline startDate venue coverImage').lean(),
  ]);
  const resolvedInitiatives = await Promise.all(initiatives.map(async (initiative) => {
    if (initiative.targetType === 'conference') {
      return { ...initiative, href: `/mun/${encodeURIComponent(initiative.targetSlug)}` };
    }
    if (initiative.targetType === 'event') {
      return { ...initiative, href: `/events/${encodeURIComponent(initiative.targetSlug)}` };
    }
    return { ...initiative, href: initiative.targetUrl };
  }));
  if (!resolvedInitiatives.length && activeConference) {
    resolvedInitiatives.push({
      eyebrow: 'Parivartan presents',
      title: activeConference.name,
      description: activeConference.description,
      image: activeConference.coverImage,
      targetType: 'conference',
      targetSlug: activeConference.slug,
      href: `/mun/${encodeURIComponent(activeConference.slug)}`,
      order: 0,
    });
  }
  const websiteCreatorMember = Boolean(websiteCreator?.memberId && websiteCreator?.memberType);
  const publicBoard = board.map((member) => ({
    ...member,
    isWebsiteCreator: isWebsiteCreatorMember(member, 'board', websiteCreator),
  }));
  const publicOCMembers = ocMembers.map((member) => ({
    ...member,
    isWebsiteCreator: isWebsiteCreatorMember(member, 'oc', websiteCreator),
  }));
  res.json({
    profile: profile || {
      name: 'Parivartan Society',
      shortName: 'Parivartan',
      tagline: '',
      introduction: '',
      mission: '',
      vision: '',
      objectives: [],
      values: [],
      logo: '',
      heroImage: '',
      contact: {},
      socialLinks: {},
    },
    board: publicBoard,
    ocMembers: publicOCMembers,
    websiteCreator: websiteCreatorMember || !websiteCreator
      ? null
      : pick(websiteCreator, ['name', 'designation', 'photo']),
    history,
    activities,
    gallery,
    initiatives: resolvedInitiatives,
    pastConferences,
  });
};

export const getPublicActivity = async (req, res) => {
  const activity = await Activity.findOne({ slug: req.params.slug, status: 'published' })
    .select('title slug category excerpt description date coverImage createdAt');
  if (!activity) return res.status(404).json({ message: 'Activity not found' });
  res.json(activity);
};

export const getPublicActivities = async (req, res) => {
  const activities = await Activity.find({ status: 'published' })
    .sort({ order: 1, date: -1 })
    .select('title slug category excerpt description date coverImage createdAt');
  res.json(activities);
};

export const getPublicGallery = async (req, res) => {
  const filter = { published: true };
  if (req.query.category) filter.category = req.query.category;
  const items = await GalleryItem.find(filter).sort({ order: 1, date: -1 }).select('image caption category eventName date order');
  res.json(items);
};

export const getPublicEvents = async (req, res) => {
  const [events, conferences] = await Promise.all([
    Event.find({ status: { $in: ['published', 'completed'] } })
      .sort({ featured: -1, order: 1, startsAt: 1 })
      .select('name slug category edition year description startsAt endsAt venue location registrationOpensAt registrationClosesAt registrationFee registrationType registrationAvailability coverImage status featured registrationUrl contact'),
    Conference.find({ status: { $in: ['upcoming', 'active', 'completed', 'archived'] } })
      .sort({ year: -1, edition: -1 })
      .select('name slug shortName edition year description startDate endDate venue registrationFee coverImage status registrationOpen registrationDeadline contact'),
  ]);
  const munEvents = conferences.map((conference) => ({
    ...conference.toObject(),
    category: 'mun',
    startsAt: conference.startDate,
    endsAt: conference.endDate,
    location: conference.venue,
    registrationOpensAt: null,
    registrationClosesAt: conference.registrationDeadline,
    registrationUrl: null,
    href: `/mun/${encodeURIComponent(conference.slug)}`,
  }));
  const allEvents = [...events.map((event) => ({ ...event.toObject(), href: `/events/${encodeURIComponent(event.slug)}` })), ...munEvents];
  const now = Date.now();
  allEvents.sort((a, b) => {
    const featuredOrder = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    if (featuredOrder) return featuredOrder;
    const aStart = a.startsAt ? new Date(a.startsAt).getTime() : Number.MAX_SAFE_INTEGER;
    const bStart = b.startsAt ? new Date(b.startsAt).getTime() : Number.MAX_SAFE_INTEGER;
    const aPast = (a.endsAt ? new Date(a.endsAt).getTime() : aStart) < now;
    const bPast = (b.endsAt ? new Date(b.endsAt).getTime() : bStart) < now;
    if (aPast !== bPast) return Number(aPast) - Number(bPast);
    return aPast ? bStart - aStart : aStart - bStart;
  });
  res.json(allEvents);
};

export const getPublicEvent = async (req, res) => {
  const event = await Event.findOne({ slug: req.params.slug, status: { $in: ['published', 'completed'] } })
    .select('name slug category edition year description highlights activities startsAt endsAt venue location registrationOpensAt registrationClosesAt registrationFee registrationType registrationAvailability paymentInstructions coverImage gallery status featured registrationUrl contact');
  if (!event) return res.status(404).json({ message: 'Event not found' });
  res.json(event);
};

export const registerForEvent = async (req, res) => {
  const event = await Event.findOne({ slug: req.params.slug, status: 'published' })
    .select('name registrationType registrationAvailability registrationOpensAt registrationClosesAt');
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (event.registrationType === 'free_entry' || event.registrationAvailability === 'not_required') {
    return res.status(400).json({ message: 'This event does not require registration' });
  }
  if (event.registrationType !== 'free_registration') {
    return res.status(400).json({ message: 'This event does not accept free registrations' });
  }
  const now = new Date();
  if (event.registrationAvailability !== 'open'
    || (event.registrationOpensAt && now < event.registrationOpensAt)
    || (event.registrationClosesAt && now > event.registrationClosesAt)) {
    return res.status(403).json({ message: 'Registration is currently closed' });
  }
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Enter a valid name and email address' });
  }
  if (phone.length > 30) return res.status(400).json({ message: 'Enter a valid phone number' });
  try {
    await EventRegistration.create({ eventId: event._id, name, email, phone });
    return res.status(201).json({ message: `You are registered for ${event.name}` });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'This email is already registered for this event' });
    console.error('Event registration failed', error);
    return res.status(500).json({ message: 'Unable to register for this event' });
  }
};

export const getAdminSocietyContent = async (req, res) => {
  const [profile, board, ocMembers, websiteCreator, history, activities, gallery, events, initiatives] = await Promise.all([
    SocietyProfile.findOne({ key: 'parivartan' }).lean(),
    BoardMember.find().sort({ order: 1, createdAt: 1 }).lean(),
    SocietyOCMember.find().sort({ order: 1, createdAt: 1 }).lean(),
    SocietyWebsiteCreator.findOne({ key: 'website-creator' }).lean(),
    HistoryMilestone.find().sort({ order: 1, date: 1 }).lean(),
    Activity.find().sort({ order: 1, date: -1 }).lean(),
    GalleryItem.find().sort({ order: 1, date: -1 }).lean(),
    Event.find().sort({ order: 1, startsAt: 1 }).lean(),
    FeaturedInitiative.find().sort({ order: 1, createdAt: 1 }).lean(),
  ]);
  const memberCreatorAssigned = Boolean(websiteCreator?.memberId && websiteCreator?.memberType);
  res.json({
    profile,
    board: board.map((member) => ({ ...member, isWebsiteCreator: isWebsiteCreatorMember(member, 'board', websiteCreator) })),
    ocMembers: ocMembers.map((member) => ({ ...member, isWebsiteCreator: isWebsiteCreatorMember(member, 'oc', websiteCreator) })),
    websiteCreator: memberCreatorAssigned ? null : websiteCreator,
    websiteCreatorAssigned: memberCreatorAssigned,
    history,
    activities,
    gallery,
    events,
    initiatives,
  });
};

export const updateSocietyProfile = async (req, res) => {
  const data = pick(req.body, editableProfileFields);
  const linkError = validateProfileLinks(data);
  if (linkError) return res.status(400).json({ message: linkError });
  try {
    const profile = await SocietyProfile.findOneAndUpdate(
      { key: 'parivartan' },
      { $set: data, $setOnInsert: { key: 'parivartan' } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
    res.json(profile);
  } catch (error) {
    reportError(res, error);
  }
};

export const listAdminResource = async (req, res) => {
  const Model = adminModels[req.params.resource];
  if (!Model) return res.status(404).json({ message: 'Content type not found' });
  const records = await Model.find().sort({ order: 1, createdAt: 1 }).lean();
  if (['board', 'oc'].includes(req.params.resource)) {
    const creatorConfig = await SocietyWebsiteCreator.findOne({ key: 'website-creator' }).select('memberId memberType').lean();
    return res.json(records.map((member) => ({
      ...member,
      isWebsiteCreator: isWebsiteCreatorMember(member, req.params.resource, creatorConfig),
    })));
  }
  res.json(records);
};

export const createAdminResource = async (req, res) => {
  const Model = adminModels[req.params.resource];
  if (!Model) return res.status(404).json({ message: 'Content type not found' });
  const data = pick(req.body, editableFields[req.params.resource]);
  if (['board', 'oc'].includes(req.params.resource)) {
    const linkError = validateMemberLinks(data);
    if (linkError) return res.status(400).json({ message: linkError });
  }
  if (['board', 'oc', 'websiteCreator'].includes(req.params.resource) && !data.photo) {
    return res.status(400).json({ message: 'Upload a profile photo for this member' });
  }
  if (['board', 'oc'].includes(req.params.resource) && !data.phone) {
    return res.status(400).json({ message: 'Enter a phone number for this member' });
  }
  if (req.params.resource === 'websiteCreator') {
    const existing = await SocietyWebsiteCreator.findOne({ key: 'website-creator' }).select('_id');
    if (existing) return res.status(409).json({ message: 'A website creator profile already exists' });
    data.key = 'website-creator';
  }
  if (req.params.resource === 'initiatives') {
    const message = await validateInitiative(data);
    if (message) return res.status(400).json({ message });
  }
  if (req.params.resource === 'events' && !safeRegistrationUrl(data.registrationUrl)) {
    return res.status(400).json({ message: 'Registration links must be relative paths or use http or https' });
  }
  if (req.params.resource === 'events') {
    const message = validateEventRegistration({ registrationType: 'paid', registrationAvailability: 'open', ...data }, { requirePaidFee: true });
    if (message) return res.status(400).json({ message });
  }
  try {
    const record = await Model.create(data);
    const memberResource = ['board', 'oc'].includes(req.params.resource);
    const designated = memberResource && req.body.isWebsiteCreator === true;
    if (designated) await setWebsiteCreatorMember(req.params.resource, record, true);
    res.status(201).json(memberResource ? { ...plainRecord(record), isWebsiteCreator: designated } : record);
  } catch (error) {
    reportError(res, error);
  }
};

export const updateAdminResource = async (req, res) => {
  const Model = adminModels[req.params.resource];
  if (!Model) return res.status(404).json({ message: 'Content type not found' });
  const data = pick(req.body, editableFields[req.params.resource]);
  if (['board', 'oc'].includes(req.params.resource)) {
    const linkError = validateMemberLinks(data);
    if (linkError) return res.status(400).json({ message: linkError });
  }
  if (['board', 'oc'].includes(req.params.resource) && !data.phone) {
    return res.status(400).json({ message: 'Enter a phone number for this member' });
  }
  if (['board', 'oc', 'websiteCreator'].includes(req.params.resource) && !data.photo) {
    return res.status(400).json({ message: 'Upload a profile photo for this member' });
  }
  if (req.params.resource === 'initiatives') {
    const message = await validateInitiative(data);
    if (message) return res.status(400).json({ message });
  }
  if (req.params.resource === 'events' && !safeRegistrationUrl(data.registrationUrl)) {
    return res.status(400).json({ message: 'Registration links must be relative paths or use http or https' });
  }
  if (req.params.resource === 'events') {
    const existing = await Event.findById(req.params.id).select('registrationType registrationAvailability registrationFee');
    if (!existing) return res.status(404).json({ message: 'Content record not found' });
    const message = validateEventRegistration({
      registrationType: data.registrationType ?? existing.registrationType,
      registrationAvailability: data.registrationAvailability ?? existing.registrationAvailability,
      registrationFee: data.registrationFee ?? existing.registrationFee,
    }, { requirePaidFee: Object.hasOwn(data, 'registrationType') || Object.hasOwn(data, 'registrationFee') });
    if (message) return res.status(400).json({ message });
  }
  try {
    const record = await Model.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      { new: true, runValidators: true },
    );
    if (!record) return res.status(404).json({ message: 'Content record not found' });
    const memberResource = ['board', 'oc'].includes(req.params.resource);
    if (memberResource) {
      const designated = Object.hasOwn(req.body, 'isWebsiteCreator')
        ? req.body.isWebsiteCreator === true
        : Boolean(await SocietyWebsiteCreator.exists({
          key: 'website-creator',
          memberId: record._id,
          memberType: req.params.resource,
        }));
      await setWebsiteCreatorMember(req.params.resource, record, designated);
      return res.json({ ...plainRecord(record), isWebsiteCreator: designated });
    }
    res.json(record);
  } catch (error) {
    reportError(res, error);
  }
};

export const deleteAdminResource = async (req, res) => {
  const Model = adminModels[req.params.resource];
  if (!Model) return res.status(404).json({ message: 'Content type not found' });
  const record = await Model.findByIdAndDelete(req.params.id);
  if (!record) return res.status(404).json({ message: 'Content record not found' });
  if (['board', 'oc'].includes(req.params.resource)) {
    await clearWebsiteCreatorMember(req.params.resource, record);
  }
  res.status(204).end();
};

export const uploadSocietyImage = async (req, res) => {
  const folder = imageFolders[req.body.folder];
  if (!folder) return res.status(400).json({ message: 'Choose a valid image destination' });
  if (!req.file) return res.status(400).json({ message: 'Select an image to upload' });
  const cloudinaryConfigured = process.env.CLOUDINARY_CLOUD_NAME
    && process.env.CLOUDINARY_API_KEY
    && process.env.CLOUDINARY_API_SECRET;
  if (!cloudinaryConfigured) {
    if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1'].includes(req.hostname)) {
      return res.status(503).json({ message: 'Photo uploads are unavailable. Configure Cloudinary before adding profile photos.' });
    }
    if (!validateImageBuffer(req.file.buffer)) {
      return res.status(400).json({ message: 'The uploaded file is not a supported image' });
    }
    const imageUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    return res.status(201).json({ url: imageUrl, publicId: '' });
  }
  try {
    const image = await uploadImageBuffer(req.file.buffer, { folder });
    res.status(201).json({ url: image.secure_url, publicId: image.public_id });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};
