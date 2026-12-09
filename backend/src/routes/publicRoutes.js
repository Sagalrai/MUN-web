import express from 'express';
import { getPublicDelegate, getPublicDelegateInConference } from '../controllers/delegateController.js';

const router = express.Router();
router.get('/delegate/:delegateId', getPublicDelegate);
router.get('/conference/:conferenceId/delegate/:delegateId', getPublicDelegateInConference);
export default router;