// Image uploads. In production images go to Cloudinary (CDN-delivered and
// automatically resized/compressed per request); locally they are written to
// server/uploads/ so development needs no accounts or keys.
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const config = require('./config');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

// Cloudinary reads CLOUDINARY_URL from the environment automatically.
const cloudinary = config.useCloudinary ? require('cloudinary').v2 : null;

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) => cb(null, /^image\//.test(file.mimetype)),
});

const diskUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      cb(null, UPLOADS_DIR);
    },
    filename: (req, file, cb) => {
      cb(null, crypto.randomUUID() + (path.extname(file.originalname).toLowerCase() || '.jpg'));
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) => cb(null, /^image\//.test(file.mimetype)),
});

// Middleware for the "images" form field (up to 3 files).
const uploadImages = (config.useCloudinary ? memoryUpload : diskUpload).array('images', 3);

function uploadBufferToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'skymarket',
        resource_type: 'image',
        // Cap the stored original: nobody needs a 12-megapixel phone photo,
        // and this keeps both storage and delivery small.
        transformation: [{ width: 1600, height: 1600, crop: 'limit', quality: 'auto:good' }],
      },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    stream.end(buffer);
  });
}

// Turns req.files into { images: [url], imageIds: [id-for-deletion] }.
async function storeUploadedImages(files = []) {
  if (!files.length) return { images: [], imageIds: [] };

  if (!config.useCloudinary) {
    return {
      images: files.map((f) => '/uploads/' + f.filename),
      imageIds: files.map((f) => 'local:' + f.filename),
    };
  }

  const results = await Promise.all(files.map((f) => uploadBufferToCloudinary(f.buffer)));
  return {
    images: results.map((r) => r.secure_url),
    imageIds: results.map((r) => r.public_id),
  };
}

// Best-effort cleanup when a listing is deleted; never fails the request.
async function deleteImages(imageIds = []) {
  for (const id of imageIds) {
    try {
      if (id.startsWith('local:')) {
        fs.unlink(path.join(UPLOADS_DIR, id.slice(6)), () => {});
      } else if (cloudinary) {
        await cloudinary.uploader.destroy(id);
      }
    } catch (err) {
      console.error('Failed to delete image', id, err.message);
    }
  }
}

module.exports = { uploadImages, storeUploadedImages, deleteImages, UPLOADS_DIR };
