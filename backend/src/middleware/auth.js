import jwt from 'jsonwebtoken';
import Volunteer from '../models/Volunteer.js';
import { canManageDelegates } from '../utils/permissions.js';

export const requireAuth = (req, res, next) => {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : null;

  if (!token) return res.status(401).json({ message: 'Authentication required' });

  try {
    req.admin = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};

export const requireAdmin = (req, res, next) => {
  if (!req.admin?.adminId || req.admin?.userType === 'oc') return res.status(403).json({ message: 'Admin access required' });
  next();
};

export const requireDelegateManagement = async (req, res, next) => {
  if (req.admin?.adminId && req.admin?.userType !== 'oc') return next();
  if (
    req.admin?.userType !== 'oc'
    || !req.admin.userId
    || String(req.admin.conferenceId) !== String(req.conference?._id)
  ) {
    return res.status(403).json({ message: 'Delegate management access required' });
  }

  try {
    const volunteer = await Volunteer.findOne({
      _id: req.admin.userId,
      conferenceId: req.conference._id,
    }).select('role');
    if (!volunteer || !canManageDelegates(volunteer.role)) {
      return res.status(403).json({ message: 'Delegate management access required' });
    }
    next();
  } catch (error) {
    next(error);
  }
};

export const requireStaff = (req, res, next) => {
  const isAdmin = Boolean(req.admin?.adminId && req.admin?.userType !== 'oc');
  const isOc = req.admin?.userType === 'oc' && req.admin?.userId && req.admin?.conferenceId;
  if (!isAdmin && !isOc) return res.status(403).json({ message: 'Staff access required' });
  next();
};

// Delegates do not have staff accounts. This token grants access only to the
// registration created in the same browser; it cannot grant dashboard access.
export const requireRegistrationAccess = (req, res, next) => {
  const token = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : null;
  if (!token) return res.status(401).json({ message: 'Registration access is required' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.type !== 'registration' || !payload.registrationId) return res.status(403).json({ message: 'Invalid registration access' });
    req.registrationAccess = payload;
    next();
  } catch {
    res.status(401).json({ message: 'Registration access has expired. Please contact the conference team.' });
  }
};

export const requireOc = (req, res, next) => {
  if (req.admin?.userType !== 'oc') return res.status(403).json({ message: 'OC access required' });
  next();
};
