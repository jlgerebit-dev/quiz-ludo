const crypto = require('node:crypto');
const { Host, User } = require('../models');

function findById(id, options) {
  return Host.findByPk(id, options);
}

function findByUserId(userId, options) {
  return Host.findOne({ where: { user_id: userId }, ...options });
}

async function findOrCreateForUser(user, transaction) {
  const options = transaction
    ? { transaction, lock: transaction.LOCK.UPDATE }
    : undefined;
  await User.findByPk(user.user_id, options);
  const existing = await findByUserId(user.user_id, options);
  if (existing) return existing;

  const salt = crypto.randomBytes(16).toString('hex');
  const randomPassword = crypto.randomBytes(32).toString('hex');
  const passwordHash = crypto.scryptSync(randomPassword, salt, 64).toString('hex');

  return Host.create({
    user_id: user.user_id,
    username: user.school_id,
    password_hash: `scrypt$${salt}$${passwordHash}`,
  }, transaction ? { transaction } : undefined);
}

module.exports = { findById, findByUserId, findOrCreateForUser };
