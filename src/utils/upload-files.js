const fs = require('node:fs/promises');
const path = require('node:path');

const COVER_DIRECTORY = path.resolve(__dirname, '..', '..', 'uploads', 'covers');

async function removeCoverFile(fileName) {
  if (!fileName || path.basename(fileName) !== fileName) {
    throw new Error('Refusing to remove a cover outside the upload directory.');
  }

  const filePath = path.resolve(COVER_DIRECTORY, fileName);
  if (path.dirname(filePath) !== COVER_DIRECTORY) {
    throw new Error('Refusing to remove a cover outside the upload directory.');
  }

  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

module.exports = { COVER_DIRECTORY, removeCoverFile };
