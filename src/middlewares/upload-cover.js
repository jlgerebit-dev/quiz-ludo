const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const multer = require('multer');
const { badRequest, AppError } = require('../errors/app-error');
const { COVER_DIRECTORY } = require('../utils/upload-files');

const TYPES = { 'image/png': '.png', 'image/jpeg': '.jpg' };
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const storage = multer.diskStorage({
  destination: COVER_DIRECTORY,
  filename: (req, file, cb) => cb(null, `set-${req.params.id}-${crypto.randomUUID()}${TYPES[file.mimetype]}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (TYPES[file.mimetype]) return cb(null, true);
    return cb(badRequest('INVALID_FILE_TYPE', 'cover must be a PNG or JPEG picture'));
  },
}).single('cover');

async function hasMatchingSignature(file) {
  const handle = await fs.open(file.path, 'r');
  try {
    const header = Buffer.alloc(8);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    if (file.mimetype === 'image/png') {
      return bytesRead === 8 && header.equals(PNG_SIGNATURE);
    }
    return bytesRead >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  } finally {
    await handle.close();
  }
}

function uploadCover(req, res, next) {
  upload(req, res, async (error) => {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') return next(new AppError(413, 'FILE_TOO_LARGE', 'cover must be at most 1 MB'));
      return next(badRequest('INVALID_UPLOAD', 'send one picture in the form field "cover"'));
    }
    if (error) return next(error);          // our own INVALID_FILE_TYPE, or a disk problem
    if (!req.file) return next(badRequest('COVER_REQUIRED', 'send one picture in the form field "cover"'));
    try {
      if (!(await hasMatchingSignature(req.file))) {
        await fs.unlink(req.file.path);
        return next(badRequest('INVALID_FILE_TYPE', 'cover contents must be a PNG or JPEG picture'));
      }
    } catch (validationError) {
      return next(validationError);
    }
    return next();
  });
}

module.exports = uploadCover;
