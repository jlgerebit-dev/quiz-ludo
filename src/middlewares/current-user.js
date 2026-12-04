// Week 12: who is calling, from the login token.
//     Authorization: Bearer <token from POST /auth/login>
// No header        -> req.user = null (requireUser answers 401 where a login is needed)
// A bad token      -> 401 INVALID_TOKEN, always (forged, damaged or expired)
// A good token     -> req.user = { user_id, school_id, role } read FRESH from the database,
//                     so a changed role or a removed account counts at once.
// Controllers and services still read only req.user: nothing else changed this week.
const token = require('../security/token');
const userRepository = require('../repositories/user.repository');
const { unauthorized } = require('../errors/app-error');

async function currentUser(req, res, next) {
  const header = req.get('Authorization');
  if (!header) {
    req.user = null;
    return next();
  }

  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) {
    throw unauthorized('Send the header as: Authorization: Bearer <token>.', 'INVALID_TOKEN');
  }

  let payload;
  try {
    payload = token.verify(match[1]);
  } catch (error) {
    const message = error.name === 'TokenExpiredError'
      ? 'Your login has expired. Log in again.'
      : 'This token is not valid. Log in again.';
    throw unauthorized(message, 'INVALID_TOKEN');
  }

  const account = await userRepository.findById(Number(payload.sub));
  if (!account) throw unauthorized('This account no longer exists.', 'INVALID_TOKEN');

  req.account = account;
  req.user = {
    user_id: account.user_id,
    school_id: account.school_id,
    role: String(account.role).toUpperCase(),
  };
  return next();
}

module.exports = currentUser;
