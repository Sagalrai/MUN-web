import crypto from 'node:crypto';
import Registration from '../models/Registration.js';
import Payment from '../models/Payment.js';
import Delegate from '../models/delegate.js';
import { uploadImageBuffer, validateImageBuffer } from '../services/cloudinary.js';

const ownsRegistration = (req, registrationId) => req.registrationAccess?.registrationId === String(registrationId);
const registrationAccessQuery = (req, registrationId) => ({
  _id: registrationId,
  ...(req.registrationAccess?.conferenceId ? { conferenceId: req.registrationAccess.conferenceId } : {}),
});

const createDelegateIfNeeded = async (registration) => {
  const existing = await Delegate.findOne({ email: registration.email, conferenceId: registration.conferenceId });
  if (existing) return existing;
  return new Delegate({
    conferenceId: registration.conferenceId,
    name: registration.name,
    email: registration.email,
    phone: registration.phone,
    school: registration.school,
    committee: 'TBD',
    country: 'TBD',
  }).save();
};

export const initiatePayment = async (req, res) => {
  try {
    const { registrationId, method } = req.body;
    if (!registrationId || !['manual', 'esewa'].includes(method)) return res.status(400).json({ message: 'A valid registration and payment method are required' });
    if (!ownsRegistration(req, registrationId)) return res.status(403).json({ message: 'You do not have access to this registration' });

    const registration = await Registration.findOne(registrationAccessQuery(req, registrationId));
    if (!registration) return res.status(404).json({ message: 'Registration not found' });
    if (registration.status !== 'pending') return res.status(409).json({ message: 'This registration already has a payment submission' });

    if (method === 'manual') {
      registration.paymentMethod = 'manual';
      await registration.save();
      return res.json({ success: true, amount: registration.registrationFee, message: 'Upload your payment proof to submit it for review.' });
    }

    const productCode = process.env.ESEWA_PRODUCT_CODE;
    const secretKey = process.env.ESEWA_SECRET_KEY;
    if (!productCode || !secretKey) return res.status(503).json({ message: 'eSewa payment is not configured yet. Use manual payment or contact the conference team.' });

    const transactionUuid = `MUN-${registrationId}-${crypto.randomUUID()}`;
    const amount = Number(registration.registrationFee).toFixed(2);
    const signedFieldNames = 'total_amount,transaction_uuid,product_code';
    const signature = crypto.createHmac('sha256', secretKey)
      .update(`total_amount=${amount},transaction_uuid=${transactionUuid},product_code=${productCode}`)
      .digest('base64');

    const payment = await new Payment({ conferenceId: registration.conferenceId, registrationId, transactionId: transactionUuid, amount: registration.registrationFee, status: 'pending', gateway: 'esewa' }).save();
    registration.paymentMethod = 'esewa';
    registration.paymentId = payment._id;
    await registration.save();

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].replace(/\/+$/, '');
    res.json({
      success: true,
      amount: registration.registrationFee,
      transactionUuid,
      form: {
        action: process.env.ESEWA_PAYMENT_URL || 'https://rc.esewa.com.np/api/epay/main/v2/form',
        fields: {
          amount,
          tax_amount: '0',
          total_amount: amount,
          transaction_uuid: transactionUuid,
          product_code: productCode,
          product_service_charge: '0',
          product_delivery_charge: '0',
          success_url: `${frontendUrl}/payment-success?registrationId=${encodeURIComponent(registrationId)}&transactionUuid=${encodeURIComponent(transactionUuid)}`,
          failure_url: `${frontendUrl}/payment-failed?registrationId=${encodeURIComponent(registrationId)}&transactionUuid=${encodeURIComponent(transactionUuid)}`,
          signed_field_names: signedFieldNames,
          signature
        }
      }
    });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'A payment transaction for this registration already exists' });
    if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid registration ID' });
    res.status(500).json({ message: 'Unable to start payment' });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { registrationId, transactionUuid } = req.body;
    if (!registrationId || !transactionUuid) return res.status(400).json({ message: 'Registration and transaction references are required' });
    if (!ownsRegistration(req, registrationId)) return res.status(403).json({ message: 'You do not have access to this registration' });

    const registration = await Registration.findOne(registrationAccessQuery(req, registrationId));
    if (!registration?.paymentId) return res.status(404).json({ message: 'Payment record not found' });
    const payment = await Payment.findOne({
      _id: registration.paymentId,
      registrationId: registration._id,
      conferenceId: registration.conferenceId,
      transactionId: transactionUuid,
    });
    if (!payment) return res.status(404).json({ message: 'Payment transaction not found' });
    if (payment.gateway !== 'esewa') return res.status(400).json({ message: 'This payment is not an eSewa transaction' });

    const productCode = process.env.ESEWA_PRODUCT_CODE;
    if (!productCode) return res.status(503).json({ message: 'eSewa verification is not configured' });
    const verifyUrl = new URL(process.env.ESEWA_VERIFY_URL || 'https://rc.esewa.com.np/api/epay/transaction/status/');
    verifyUrl.searchParams.set('product_code', productCode);
    verifyUrl.searchParams.set('total_amount', payment.amount.toFixed(2));
    verifyUrl.searchParams.set('transaction_uuid', transactionUuid);

    const response = await fetch(verifyUrl, { headers: { Accept: 'application/json' } });
    if (!response.ok) return res.status(502).json({ message: 'Unable to verify payment with eSewa' });
    const result = await response.json();

    const resultMatchesTransaction = result.transaction_uuid === transactionUuid
      && (!result.product_code || result.product_code === productCode)
      && (!result.total_amount || Number(result.total_amount) === Number(payment.amount));

    if (result.status === 'COMPLETE' && resultMatchesTransaction) {
      payment.status = 'success';
      await payment.save();
      registration.status = 'verified';
      await registration.save();
      const delegate = await createDelegateIfNeeded(registration);
      return res.json({ success: true, status: 'verified', delegateId: delegate.delegateId });
    }

    if (result.status === 'PENDING') return res.json({ success: false, status: 'pending', message: 'Payment is still pending' });

    payment.status = 'failed';
    await payment.save();
    registration.status = 'failed';
    await registration.save();
    return res.json({ success: false, status: 'failed', message: 'Payment failed or was not completed' });
  } catch (error) {
    res.status(500).json({ message: 'Unable to verify payment' });
  }
};

export const getPaymentStatus = async (req, res) => {
  try {
    if (!ownsRegistration(req, req.params.registrationId)) return res.status(403).json({ message: 'You do not have access to this registration' });
    const registration = await Registration.findOne(registrationAccessQuery(req, req.params.registrationId))
      .select('name email status paymentMethod paymentId conferenceId');
    if (!registration) return res.status(404).json({ message: 'Registration not found' });
    let delegateId = null;
    if (registration.status === 'verified') {
      const delegate = await Delegate.findOne({ email: registration.email, conferenceId: registration.conferenceId }).select('delegateId');
      delegateId = delegate?.delegateId || null;
    }
    res.json({ status: registration.status, paymentMethod: registration.paymentMethod, delegateId, name: registration.name });
  } catch (error) {
    res.status(500).json({ message: 'Unable to load payment status' });
  }
};

export const uploadPaymentProof = async (req, res) => {
  try {
    const { registrationId, transactionId } = req.body;
    const paymentReference = String(transactionId || '').trim();
    if (!registrationId || !req.file || !paymentReference) return res.status(400).json({ message: 'Registration, transaction reference, and payment-proof image are required' });
    if (paymentReference.length > 100) return res.status(400).json({ message: 'Transaction reference must be 100 characters or fewer' });
    if (!ownsRegistration(req, registrationId)) return res.status(403).json({ message: 'You do not have access to this registration' });

    const registration = await Registration.findOne(registrationAccessQuery(req, registrationId));
    if (!registration) return res.status(404).json({ message: 'Registration not found' });
    if (registration.status !== 'pending' || registration.paymentId) return res.status(409).json({ message: 'A payment has already been submitted for this registration' });
    if (!validateImageBuffer(req.file.buffer)) return res.status(400).json({ message: 'The uploaded file is not a supported image' });

    const cloudinaryConfigured = process.env.CLOUDINARY_CLOUD_NAME
      && process.env.CLOUDINARY_API_KEY
      && process.env.CLOUDINARY_API_SECRET;
    const uploaded = cloudinaryConfigured
      ? await uploadImageBuffer(req.file.buffer, { folder: 'qrmun/payment-proofs' })
      : null;
    const payment = await new Payment({ conferenceId: registration.conferenceId, registrationId, transactionId: paymentReference, amount: registration.registrationFee, status: 'pending', gateway: 'manual' }).save();
    if (uploaded) {
      registration.paymentProof = uploaded.secure_url;
      registration.paymentProofPublicId = uploaded.public_id;
      registration.paymentProofData = undefined;
      registration.paymentProofContentType = undefined;
    } else {
      registration.paymentProofData = req.file.buffer;
      registration.paymentProofContentType = req.file.mimetype;
      registration.paymentProof = undefined;
      registration.paymentProofPublicId = undefined;
    }
    registration.paymentMethod = 'manual';
    registration.paymentId = payment._id;
    registration.status = 'paid';
    await registration.save();
    res.status(201).json({ success: true, status: 'paid', message: 'Payment proof submitted for review.' });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'A payment has already been submitted for this registration' });
    if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid registration ID' });
    res.status(500).json({ message: 'Unable to submit payment proof' });
  }
};

export const getManualPaymentProof = async (req, res) => {
  try {
    const registration = await Registration.findOne({ _id: req.params.registrationId, conferenceId: req.conference._id })
      .select('+paymentProofData paymentProof paymentProofContentType');
    if (!registration) return res.status(404).json({ message: 'Registration not found' });
    if (registration.paymentProof) return res.redirect(registration.paymentProof);
    if (!registration.paymentProofData || !registration.paymentProofContentType) {
      return res.status(404).json({ message: 'Payment proof not found' });
    }
    res.set('Content-Type', registration.paymentProofContentType);
    res.set('Cache-Control', 'private, no-store');
    res.send(registration.paymentProofData);
  } catch (error) {
    if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid registration ID' });
    res.status(500).json({ message: 'Unable to load payment proof' });
  }
};

export const listManualPaymentSubmissions = async (req, res) => {
  try {
    const payments = await Payment.find({ conferenceId: req.conference._id, gateway: 'manual', status: 'pending' })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate({
        path: 'registrationId',
        match: { conferenceId: req.conference._id },
        select: 'name email phone school age grade status paymentProof createdAt',
      })
      .select('transactionId amount status createdAt');
    res.json(payments.filter((payment) => payment.registrationId));
  } catch {
    res.status(500).json({ message: 'Unable to load payment submissions' });
  }
};

export const confirmManualPayment = async (req, res) => {
  try {
    const registration = await Registration.findOne({ _id: req.params.registrationId, conferenceId: req.conference._id });
    if (!registration) return res.status(404).json({ message: 'Registration not found' });
    if (registration.status === 'verified') return res.status(409).json({ message: 'Payment is already verified' });
    if (registration.status !== 'paid' || !registration.paymentId) return res.status(400).json({ message: 'No submitted payment proof exists for this registration' });

    const payment = await Payment.findOne({ _id: registration.paymentId, registrationId: registration._id, conferenceId: req.conference._id });
    if (!payment) return res.status(400).json({ message: 'Payment record not found' });
    payment.status = 'success';
    await payment.save();
    registration.status = 'verified';
    await registration.save();
    const delegate = await createDelegateIfNeeded(registration);
    res.json({ success: true, message: 'Manual payment confirmed', delegateId: delegate.delegateId });
  } catch (error) {
    if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid registration ID' });
    res.status(500).json({ message: 'Unable to confirm payment' });
  }
};

export const rejectManualPayment = async (req, res) => {
  try {
    const registration = await Registration.findOne({ _id: req.params.registrationId, conferenceId: req.conference._id });
    if (!registration) return res.status(404).json({ message: 'Registration not found' });
    if (registration.status !== 'paid' || !registration.paymentId) return res.status(400).json({ message: 'No submitted payment proof exists for this registration' });

    const payment = await Payment.findOne({ _id: registration.paymentId, registrationId: registration._id, conferenceId: req.conference._id });
    if (payment) {
      payment.status = 'rejected';
      await payment.save();
    }
    registration.status = 'rejected';
    await registration.save();
    res.json({ success: true, status: 'rejected', message: 'Payment proof rejected' });
  } catch (error) {
    res.status(500).json({ message: 'Unable to reject payment' });
  }
};
