import express from 'express';
import multer from 'multer';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { supportedImageTypes } from '../services/cloudinary.js';
import {
  createAdminResource,
  deleteAdminResource,
  getAdminSocietyContent,
  getPublicActivity,
  getPublicActivities,
  getPublicEvent,
  getPublicEvents,
  registerForEvent,
  getPublicGallery,
  getPublicSociety,
  listAdminResource,
  updateAdminResource,
  updateSocietyProfile,
  uploadSocietyImage,
} from '../controllers/societyController.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, callback) => callback(null, supportedImageTypes.has(file.mimetype)),
});

router.get('/', getPublicSociety);
router.get('/activities', getPublicActivities);
router.get('/activities/:slug', getPublicActivity);
router.get('/events', getPublicEvents);
router.post('/events/:slug/register', registerForEvent);
router.get('/events/:slug', getPublicEvent);
router.get('/gallery', getPublicGallery);

router.use('/admin', requireAuth, requireAdmin);
router.get('/admin', getAdminSocietyContent);
router.put('/admin/profile', updateSocietyProfile);
router.post('/admin/assets', upload.single('image'), uploadSocietyImage);
router.get('/admin/:resource', listAdminResource);
router.post('/admin/:resource', createAdminResource);
router.put('/admin/:resource/:id', updateAdminResource);
router.delete('/admin/:resource/:id', deleteAdminResource);

export default router;
