jest.mock('cloudinary', () => ({
  v2: { uploader: { upload_stream: jest.fn() } },
}));

const cloudinary = require('cloudinary').v2;
const { uploadImages, uploadVideo } = require('../controllers/uploadController');

const response = () => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  return res;
};

const originalUrl = process.env.CLOUDINARY_URL;
afterEach(() => {
  if (originalUrl === undefined) delete process.env.CLOUDINARY_URL;
  else process.env.CLOUDINARY_URL = originalUrl;
  jest.resetAllMocks();
});

test('returns cloud URLs for uploaded images', async () => {
  process.env.CLOUDINARY_URL = 'configured';
  cloudinary.uploader.upload_stream.mockImplementation((options, callback) => ({
    end: () => callback(null, { secure_url: 'https://example.com/image.png' }),
  }));
  const res = response();
  const next = jest.fn();
  await uploadImages({ files: [{ buffer: Buffer.from('image') }] }, res, next);
  expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
    { resource_type: 'image' }, expect.any(Function)
  );
  expect(res.json).toHaveBeenCalledWith({
    success: true, data: { urls: ['https://example.com/image.png'] },
  });
  expect(next).not.toHaveBeenCalled();
});

test('uploads videos as video resources', async () => {
  process.env.CLOUDINARY_URL = 'configured';
  cloudinary.uploader.upload_stream.mockImplementation((options, callback) => ({
    end: () => callback(null, { secure_url: 'https://example.com/video.mp4' }),
  }));
  const res = response();
  await uploadVideo({ file: { buffer: Buffer.from('video') } }, res, jest.fn());
  expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
    { resource_type: 'video' }, expect.any(Function)
  );
  expect(res.json).toHaveBeenCalledWith({
    success: true, data: { url: 'https://example.com/video.mp4' },
  });
});

test('passes cloud upload failures to the error handler', async () => {
  process.env.CLOUDINARY_URL = 'configured';
  const error = new Error('Upload failed');
  cloudinary.uploader.upload_stream.mockImplementation((options, callback) => ({
    end: () => callback(error),
  }));
  const next = jest.fn();
  await uploadImages({ files: [{ buffer: Buffer.from('image') }] }, response(), next);
  expect(next).toHaveBeenCalledWith(error);
});
