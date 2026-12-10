import express from 'express';
import { createRegistration, getRegistrationById, requestRegistrationRecovery, verifyRegistrationRecovery } from '../controllers/registrationController.js';
import { requireRegistrationAccess } from '../middleware/auth.js';
import { requireConference } from '../middleware/conference.js';

const router = express.Router();

router.post('/', requireConference, createRegistration);
router.post('/recovery/request', requireConference, requestRegistrationRecovery);
router.post('/recovery/verify', requireConference, verifyRegistrationRecovery);
router.get('/:id', requireRegistrationAccess, getRegistrationById);

export default router;
