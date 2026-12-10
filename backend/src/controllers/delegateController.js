import Delegate from '../models/delegate.js';
import Conference from '../models/Conference.js';
import { getPagination, pageResult } from '../utils/pagination.js';

export const getDelegates = async (req, res) => {
  try {
    const { search, committee, country, school } = req.query;
    let query = { conferenceId: req.conference._id };

    if (search) {
      if (typeof search !== 'string' || search.length > 100) return res.status(400).json({ message: 'Search must be 100 characters or fewer' });
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { delegateId: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
        { school: { $regex: escapedSearch, $options: 'i' } }
      ];
    }

    if (committee) query.committee = committee;
    if (country) query.country = country;
    if (school) query.school = school;

    const pagination = getPagination(req.query);
    const [delegates, total] = await Promise.all([
      Delegate.find(query).sort({ createdAt: -1, _id: -1 }).skip(pagination.skip).limit(pagination.limit),
      Delegate.countDocuments(query),
    ]);
    res.json(pageResult(delegates, total, pagination));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getDelegateById = async (req, res) => {
  try {
    const delegate = await Delegate.findOne({ delegateId: req.params.id, conferenceId: req.conference._id });
    if (!delegate) {
      return res.status(404).json({ message: 'Delegate not found' });
    }
    res.json(delegate);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createDelegate = async (req, res) => {
  try {
    const { name, email, phone, school, committee, country } = req.body;
    if (!name || !email || !phone || !school || !committee || !country) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const delegate = new Delegate({
      name,
      conferenceId: req.conference._id,
      email,
      phone,
      school,
      committee,
      country
    });

    const savedDelegate = await delegate.save();
    res.status(201).json(savedDelegate);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateDelegate = async (req, res) => {
  try {
    const { name, email, phone, school, committee, country } = req.body;
    const delegate = await Delegate.findOneAndUpdate(
      { delegateId: req.params.id, conferenceId: req.conference._id },
      { name, email, phone, school, committee, country },
      { returnDocument: 'after', runValidators: true }
    );

    if (!delegate) {
      return res.status(404).json({ message: 'Delegate not found' });
    }
    res.json(delegate);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteDelegate = async (req, res) => {
  try {
    const delegate = await Delegate.findOneAndDelete({ delegateId: req.params.id, conferenceId: req.conference._id });
    if (!delegate) {
      return res.status(404).json({ message: 'Delegate not found' });
    }
    res.json({ message: 'Delegate deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPublicDelegate = async (req, res) => {
  try {
    const delegateId = decodeURIComponent(req.params.delegateId).trim();
    const delegate = await Delegate.findOne({ delegateId }).populate('conferenceId', 'name shortName').select('delegateId name school country committee conferenceId');
    if (!delegate) return res.status(404).json({ message: 'Delegate not found' });
    res.json({ ...delegate.toObject(), conferenceName: delegate.conferenceId?.name });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getPublicDelegateInConference = async (req, res) => {
  try {
    const conference = await Conference.findById(req.params.conferenceId).select('name shortName');
    if (!conference) return res.status(404).json({ message: 'Conference not found' });
    const delegateId = decodeURIComponent(req.params.delegateId).trim();
    const delegate = await Delegate.findOne({ delegateId, conferenceId: conference._id })
      .select('delegateId name school country committee');
    if (!delegate) return res.status(404).json({ message: 'Delegate not found in this conference' });
    res.json({ ...delegate.toObject(), conferenceName: conference.name });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};