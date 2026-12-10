import Oc from '../models/Oc.js';
import { getPagination, pageResult } from '../utils/pagination.js';

export const getOcs = async (req, res) => {
  try {
    const { search, role, school } = req.query;
    const query = { conferenceId: req.conference._id };

    if (search) {
      if (typeof search !== 'string' || search.length > 100) return res.status(400).json({ message: 'Search must be 100 characters or fewer' });
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [
        { name: { $regex: escapedSearch, $options: 'i' } },
        { ocId: { $regex: escapedSearch, $options: 'i' } },
        { email: { $regex: escapedSearch, $options: 'i' } },
        { school: { $regex: escapedSearch, $options: 'i' } }
      ];
    }

    if (role) query.role = role;
    if (school) query.school = school;

    const pagination = getPagination(req.query);
    const [ocs, total] = await Promise.all([
      Oc.find(query).sort({ createdAt: -1, _id: -1 }).skip(pagination.skip).limit(pagination.limit),
      Oc.countDocuments(query),
    ]);
    res.json(pageResult(ocs, total, pagination));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getOcById = async (req, res) => {
  try {
    const oc = await Oc.findOne({ ocId: req.params.id, conferenceId: req.conference._id });
    if (!oc) return res.status(404).json({ message: 'OC not found' });
    res.json(oc);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createOc = async (req, res) => {
  try {
    const { name, email, phone, school, role } = req.body;
    if (!name || !email || !phone || !school || !role) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const oc = await new Oc({ name, email, phone, school, role, conferenceId: req.conference._id }).save();
    res.status(201).json(oc);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateOc = async (req, res) => {
  try {
    const { name, email, phone, school, role} = req.body;
    const oc = await Oc.findOneAndUpdate(
      { ocId: req.params.id, conferenceId: req.conference._id },
      { name, email, phone, school, role},
      { returnDocument: 'after', runValidators: true }
    );
    if (!oc) return res.status(404).json({ message: 'OC not found' });
    res.json(oc);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteOc = async (req, res) => {
  try {
    const oc = await Oc.findOneAndDelete({ ocId: req.params.id, conferenceId: req.conference._id });
    if (!oc) return res.status(404).json({ message: 'OC not found' });
    res.json({ message: 'OC deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};