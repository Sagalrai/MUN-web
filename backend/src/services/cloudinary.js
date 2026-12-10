import { v2 as cloudinary } from 'cloudinary';

export const supportedImageTypes = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

export const validateImageBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  const jpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const png = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  const heif = buffer.subarray(4, 12).toString('ascii').startsWith('ftyp');
  return jpeg || png || webp || heif;
};

export const uploadImageBuffer = (buffer, options = {}) => new Promise((resolve, reject) => {
  if (!buffer?.length) return reject(new Error('Image file is empty'));
  if (!validateImageBuffer(buffer)) return reject(new Error('The uploaded file is not a supported image'));
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return reject(new Error('Cloudinary storage is not configured'));
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  const stream = cloudinary.uploader.upload_stream({
    folder: options.folder || 'qrmun',
    resource_type: 'image',
    ...options,
  }, (error, result) => error ? reject(error) : resolve(result));

  stream.end(buffer);
});

export default cloudinary;
