// @desc    Upload product images
// @route   POST /api/upload/images
// @access  Private
const uploadImages = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'Please upload at least one image' });
    }

    const urls = await Promise.all(req.files.map(file => mediaUrl(file, 'image')));
    res.status(200).json({ success: true, data: { urls } });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload product video
// @route   POST /api/upload/video
// @access  Private
const uploadVideo = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a video' });
    }

    const url = await mediaUrl(req.file, 'video');
    res.status(200).json({ success: true, data: { url } });
  } catch (error) {
    next(error);
  }
};

module.exports = { uploadImages, uploadVideo };
const cloudinary = require('cloudinary').v2;

// Upload buffered media to the configured cloud provider. Local development
// can continue to use files in server/uploads.
const mediaUrl = async (file, resourceType) => {
  if (!file.buffer) return `/uploads/${file.filename}`;
  if (!process.env.CLOUDINARY_URL) {
    throw Object.assign(new Error('Media storage is unavailable.'), { statusCode: 503 });
  }
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: resourceType },
      (error, uploaded) => error ? reject(error) : resolve(uploaded)
    );
    stream.end(file.buffer);
  });
  return result.secure_url;
};
