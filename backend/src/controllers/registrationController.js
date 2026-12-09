import Registration from '../models/Registration.js';
import jwt from 'jsonwebtoken';
import { isConferenceRegistrationOpen } from '../services/registrationPolicy.js';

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

    // Resume an unfinished registration instead of creating a duplicate record.
    const existingRegistration = await Registration.findOne({ email: normalizedEmail, conferenceId: conference._id });
    if (existingRegistration) {
      if (existingRegistration.status === 'pending') {
        return res.status(200).json({
          registration: existingRegistration,
          accessToken: registrationToken(existingRegistration),
          resumed: true
        });
      }
      return res.status(409).json({
        message: 'This email already has a completed or rejected registration. Please contact the conference team.'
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
