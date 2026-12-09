import express from 'express';
import { createRegistration, getRegistrationById } from '../controllers/registrationController.js';
import { requireRegistrationAccess } from '../middleware/auth.js';
import { requireConference } from '../middleware/conference.js';

const router = express.Router();

router.post('/', requireConference, createRegistration);
router.get('/:id', requireRegistrationAccess, getRegistrationById);

export default router;
