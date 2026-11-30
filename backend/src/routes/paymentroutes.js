import express from 'express';
import multer from 'multer';
import { initiatePayment, verifyPayment, confirmManualPayment, rejectManualPayment, uploadPaymentProof, getPaymentStatus, listManualPaymentSubmissions, getManualPaymentProof } from '../controllers/paymentcontroller.js';
import { requireAdmin, requireAuth, requireRegistrationAccess } from '../middleware/auth.js';
import { supportedImageTypes } from '../services/cloudinary.js';

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!supportedImageTypes.has(file.mimetype)) {
      const error = new Error('Payment proof must be a JPG, PNG, WebP, HEIC, or HEIF image');
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  },
});

router.post('/initiate', requireRegistrationAccess, initiatePayment);
router.post('/verify', requireRegistrationAccess, verifyPayment);
router.post('/upload-proof', requireRegistrationAccess, upload.single('proof'), uploadPaymentProof);
router.get('/status/:registrationId', requireRegistrationAccess, getPaymentStatus);
router.get('/admin/proof/:registrationId', requireAuth, requireAdmin, getManualPaymentProof);
router.get('/admin/submissions', requireAuth, requireAdmin, listManualPaymentSubmissions);
router.patch('/confirm/:registrationId', requireAuth, requireAdmin, confirmManualPayment);
router.patch('/reject/:registrationId', requireAuth, requireAdmin, rejectManualPayment);

export default router;
