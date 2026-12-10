import crypto from 'node:crypto';

export const isRecoveryEmailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export const createRecoveryCode = () => crypto.randomInt(100000, 1000000).toString();

export const hashRecoveryCode = (registrationId, email, code) => crypto
  .createHmac('sha256', process.env.JWT_SECRET)
  .update(`${registrationId}:${email}:${code}`)
  .digest('hex');

export const sendRecoveryCodeEmail = async (email, code) => {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [email],
      subject: 'Your conference registration recovery code',
      text: `Your recovery code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      html: `<p>Your conference registration recovery code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>It expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Resend responded with status ${response.status}`);
};
