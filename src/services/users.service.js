const userRepository = require('../repositories/user.repository');
const { conflict, notFound } = require('../errors/app-error');
const { publicUser } = require('./auth.service');

async function list() {
  const accounts = await userRepository.findAll();
  return accounts.map(publicUser);
}

async function changeRole(userId, role, requestingUserId) {
  const account = await userRepository.findById(userId);
  if (!account) throw notFound('USER_NOT_FOUND', 'No account has that user ID.');

  if (Number(userId) === Number(requestingUserId) && String(account.role).toUpperCase() !== role) {
    throw conflict('SELF_ROLE_CHANGE', 'You cannot change your own administrator role.');
  }

  await userRepository.update(account, { role });
  return publicUser(account);
}

module.exports = { list, changeRole };
