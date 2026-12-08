const multer = require('multer');
const path = require('path');

const allowedTypes = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp']
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter(req, file, cb) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowedTypes[extension]?.includes(file.mimetype)) {
      return cb(null, true);
    }
    const error = new Error('Only JPG, PNG, and WebP images are allowed');
    error.statusCode = 400;
    cb(error);
  }
});

module.exports = upload;
