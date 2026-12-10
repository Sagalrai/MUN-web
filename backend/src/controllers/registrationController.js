import crypto from 'node:crypto';
import Registration from '../models/Registration.js';
import jwt from 'jsonwebtoken';
import { isConferenceRegistrationOpen } from '../services/registrationPolicy.js';
import {
  createRecoveryCode,
  hashRecoveryCode,
  isRecoveryEmailConfigured,
  sendRecoveryCodeEmail,
} from '../services/registrationRecovery.js';

const registrationToken = (registration) => jwt.sign(
  {
    type: 'registration',
    registrationId: registration._id.toString(),
    conferenceId: registration.conferenceId.toString(),
  },
  process.env.JWT_SECRET,
  { expiresIn: '30d' }
);

export const createRegistration = async (req, res) => {
  try {
    const { name, email, phone, school, age, grade } = req.body;
    const conference = req.conference;
    if (!isConferenceRegistrationOpen(conference)) {
      return res.status(403).json({ message: 'Registration is closed for this conference' });
    }

    if (!name?.trim() || !email?.trim() || !phone?.trim() || !school?.trim() || !age || !grade?.trim()) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    if (name.trim().length < 2 || name.trim().length > 100) return res.status(400).json({ message: 'Enter a valid full name' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ message: 'Enter a valid email address' });
    if (!/^\+977\d{10}$/.test(phone)) return res.status(400).json({ message: 'Enter a valid Nepal phone number' });
    if (!Number.isInteger(Number(age)) || Number(age) < 8 || Number(age) > 100) return res.status(400).json({ message: 'Enter a valid age' });
    if (school.trim().length > 150 || grade.trim().length > 100) return res.status(400).json({ message: 'School or grade information is too long' });

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedPhone = phone.trim();

    const existingRegistration = await Registration.findOne({ email: normalizedEmail, conferenceId: conference._id });
    if (existingRegistration) {
      return res.status(409).json({
        message: 'This email already has a registration for this conference. Please contact the conference team.'
      });
    }

    const registration = new Registration({
      name: name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      school: school.trim(),
      age: Number(age),
      grade: grade.trim(),
      conferenceId: conference._id,
      registrationFee: conference.registrationFee,
    });

    const savedRegistration = await registration.save();
    res.status(201).json({ registration: savedRegistration, accessToken: registrationToken(savedRegistration) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'This email already has a registration for this conference.' });
    res.status(500).json({ message: 'Unable to create registration' });
  }
};

export const requestRegistrationRecovery = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Enter a valid email address' });
  }
  if (!isRecoveryEmailConfigured()) {
    return res.status(503).json({ message: 'Registration recovery is temporarily unavailable' });
  }

  try {
    const now = new Date();
    const cooldownCutoff = new Date(now.getTime() - 60 * 1000);
    const registration = await Registration.findOne({
      email,
      conferenceId: req.conference._id,
      status: 'pending',
    }).select('_id recoveryRequestedAt');

    if (registration && (!registration.recoveryRequestedAt || registration.recoveryRequestedAt <= cooldownCutoff)) {
      const code = createRecoveryCode();
      const codeHash = hashRecoveryCode(registration._id.toString(), email, code);
      const updated = await Registration.findOneAndUpdate({
        _id: registration._id,
        status: 'pending',
        $or: [
          { recoveryRequestedAt: { $exists: false } },
          { recoveryRequestedAt: null },
          { recoveryRequestedAt: { $lte: cooldownCutoff } },
        ],
      }, {
        $set: {
          recoveryCodeHash: codeHash,
          recoveryExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),
          recoveryRequestedAt: now,
          recoveryAttempts: 0,
        },
      }, { returnDocument: 'after' }).select('_id');

      if (updated) {
        try {
          await sendRecoveryCodeEmail(email, code);
        } catch (error) {
          console.error('Registration recovery email delivery failed', error.message);
        }
      }
    }

    res.status(202).json({ message: 'If a pending registration matches, a recovery code has been emailed.' });
  } catch (error) {
    console.error('Registration recovery request failed', error.message);
    res.status(500).json({ message: 'Unable to process registration recovery' });
  }
};

export const verifyRegistrationRecovery = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const code = String(req.body.code || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: 'Enter the email address and six-digit recovery code' });
  }

  try {
    const now = new Date();
    const registration = await Registration.findOne({
      email,
      conferenceId: req.conference._id,
      status: 'pending',
      recoveryExpiresAt: { $gt: now },
      recoveryAttempts: { $lt: 5 },
    }).select('+recoveryCodeHash');

    if (!registration?.recoveryCodeHash) {
      return res.status(400).json({ message: 'The recovery code is invalid or expired' });
    }

    const suppliedHash = hashRecoveryCode(registration._id.toString(), email, code);
    const storedHash = Buffer.from(registration.recoveryCodeHash, 'hex');
    const actualHash = Buffer.from(suppliedHash, 'hex');
    if (storedHash.length !== actualHash.length || !crypto.timingSafeEqual(storedHash, actualHash)) {
      await Registration.updateOne({
        _id: registration._id,
        recoveryCodeHash: registration.recoveryCodeHash,
        recoveryExpiresAt: { $gt: now },
        recoveryAttempts: { $lt: 5 },
      }, { $inc: { recoveryAttempts: 1 } });
      return res.status(400).json({ message: 'The recovery code is invalid or expired' });
    }

    const recovered = await Registration.findOneAndUpdate({
      _id: registration._id,
      status: 'pending',
      recoveryCodeHash: registration.recoveryCodeHash,
      recoveryExpiresAt: { $gt: now },
      recoveryAttempts: { $lt: 5 },
    }, {
      $unset: { recoveryCodeHash: 1, recoveryExpiresAt: 1 },
    }, { returnDocument: 'after' }).select('_id conferenceId');
    if (!recovered) return res.status(400).json({ message: 'The recovery code is invalid or expired' });

    res.json({
      registration: { _id: recovered._id },
      accessToken: registrationToken(recovered),
    });
  } catch (error) {
    console.error('Registration recovery verification failed', error.message);
    res.status(500).json({ message: 'Unable to verify registration recovery' });
  }
};

export const getRegistrationById = async (req, res) => {
  try {
    if (req.registrationAccess.registrationId !== req.params.id) return res.status(403).json({ message: 'You do not have access to this registration' });
    const registration = await Registration.findOne({
      _id: req.params.id,
      ...(req.registrationAccess.conferenceId ? { conferenceId: req.registrationAccess.conferenceId } : {}),
    });
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }
    if (req.registrationAccess.conferenceId && String(req.registrationAccess.conferenceId) !== String(registration.conferenceId)) {
      return res.status(403).json({ message: 'Registration conference does not match your access token' });
    }
    res.json(registration);
  } catch (error) {
    if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid registration ID' });
    res.status(500).json({ message: 'Unable to load registration' });
  }
};
