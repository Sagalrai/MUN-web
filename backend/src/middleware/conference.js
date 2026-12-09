import mongoose from 'mongoose';
import Conference from '../models/Conference.js';

export const conferenceFilter = (req) => ({ conferenceId: req.conference._id });

export const requireConference = async (req, res, next) => {
  try {
    const requestedId = req.admin
      ? req.get('x-conference-id') || req.query.conferenceId || req.body?.conferenceId || req.admin.conferenceId
      : req.body?.conferenceId || req.query.conferenceId;
    if (requestedId && !mongoose.isValidObjectId(requestedId)) {
      return res.status(400).json({ message: 'A valid conference selection is required' });
    }

    const conference = requestedId
      ? await Conference.findById(requestedId)
      : await Conference.findOne({ status: 'active' }).sort({ year: -1, edition: -1 });
    if (!conference) return res.status(404).json({ message: 'Conference not found' });
    if (req.admin?.userType === 'oc' && String(req.admin.conferenceId) !== String(conference._id)) {
      return res.status(403).json({ message: 'You do not have access to this conference' });
    }
    req.conference = conference;
    next();
  } catch (error) {
    next(error);
  }
};

export const publicConference = async (req, res, next) => {
  try {
    const requestedId = req.params.id || req.query.conferenceId;
    if (requestedId && !mongoose.isValidObjectId(requestedId)) {
      return res.status(400).json({ message: 'A valid conference is required' });
    }
    const conference = requestedId && mongoose.isValidObjectId(requestedId)
      ? await Conference.findById(requestedId)
      : await Conference.findOne({ status: 'active' }).sort({ year: -1, edition: -1 });
    if (!conference) return res.status(404).json({ message: 'No active conference is configured' });
    if (conference.status === 'draft') return res.status(404).json({ message: 'Conference is not publicly available' });
    req.conference = conference;
    next();
  } catch (error) {
    next(error);
  }
};
