import express from 'express';
import multer from 'multer';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { publicConference } from '../middleware/conference.js';
import { supportedImageTypes } from '../services/cloudinary.js';
import {
  activateConference,
  archiveConference,
  createConference,
  deleteConference,
  getActiveConference,
  getConferenceStatistics,
  getPublicConference,
  getPublicConferenceBySlug,
  listLoginConferences,
  listConferences,
  updateConference,
  uploadConferenceAssets,
} from '../controllers/conferenceController.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => callback(null, supportedImageTypes.has(file.mimetype)),
});

router.get('/active', getActiveConference);
router.get('/available', listLoginConferences);
router.get('/slug/:slug', getPublicConferenceBySlug);
router.get('/public/:id', publicConference, getPublicConference);
router.use(requireAuth, requireAdmin);
router.get('/', listConferences);
router.post('/', createConference);
router.get('/:id/statistics', getConferenceStatistics);
router.put('/:id', updateConference);
router.delete('/:id', deleteConference);
router.post('/:id/activate', activateConference);
router.post('/:id/archive', archiveConference);
router.post('/:id/assets', upload.fields([
  { name: 'logo', maxCount: 1 },
  { name: 'coverImage', maxCount: 1 },
  { name: 'paymentQrImage', maxCount: 1 },
]), uploadConferenceAssets);

export default router;
