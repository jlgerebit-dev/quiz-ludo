const userRepository = require('../repositories/user.repository');
const password = require('../security/password');
const token = require('../security/token');
const env = require('../config/env');
const { unauthorized, conflict } = require('../errors/app-error');

const INVALID_CREDENTIALS = 'School ID or password is incorrect.';

function publicUser(account) {
  return {
    user_id: account.user_id,
    school_id: account.school_id,
    full_name: account.full_name,
    email: account.email,
    role: String(account.role).toUpperCase(),
  };
}

async function register(input) {
  if (await userRepository.findBySchoolId(input.school_id)) {
    throw conflict('SCHOOL_ID_TAKEN', 'That school ID is already registered.');
  }
  if (await userRepository.findByEmail(input.email)) {
    throw conflict('EMAIL_TAKEN', 'That email is already registered.');
  }

  const password_hash = await password.hash(input.password);
  const account = await userRepository.create({
    school_id: input.school_id,
    full_name: input.full_name,
    email: input.email,
    role: 'PLAYER',
    password_hash,
  });
  return publicUser(account);
}

async function login(input) {
  const account = await userRepository.findForLogin(input.school_id);
  const valid = await password.matches(input.password, account?.password_hash);
  if (!valid) throw unauthorized(INVALID_CREDENTIALS, 'INVALID_CREDENTIALS');

  const accessToken = token.issue(account);
  return {
    token: accessToken,
    token_type: 'Bearer',
    expires_in: env.jwt.expiresIn,
    user: publicUser(account),
  };
}

module.exports = { register, login, publicUser };
