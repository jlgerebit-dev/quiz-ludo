jest.mock('../../src/repositories/user.repository', () => ({
  findBySchoolId: jest.fn(),
  findByEmail: jest.fn(),
  findForLogin: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../../src/security/password', () => ({
  hash: jest.fn(),
  matches: jest.fn(),
}));
jest.mock('../../src/security/token', () => ({ issue: jest.fn() }));

const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');
const token = require('../../src/security/token');
const authService = require('../../src/services/auth.service');

beforeEach(() => jest.clearAllMocks());

test('register rejects a duplicate school ID', async () => {
  userRepository.findBySchoolId.mockResolvedValue({ user_id: 1 });
  await expect(authService.register({ school_id: 'SU-0001' })).rejects.toMatchObject({
    status: 409,
    code: 'SCHOOL_ID_TAKEN',
  });
  expect(userRepository.create).not.toHaveBeenCalled();
});

test('register rejects a duplicate email', async () => {
  userRepository.findBySchoolId.mockResolvedValue(null);
  userRepository.findByEmail.mockResolvedValue({ user_id: 1 });
  await expect(authService.register({ school_id: 'SU-0002', email: 'used@example.test' })).rejects.toMatchObject({
    status: 409,
    code: 'EMAIL_TAKEN',
  });
  expect(userRepository.create).not.toHaveBeenCalled();
});

test('register hashes the password and always creates a PLAYER', async () => {
  userRepository.findBySchoolId.mockResolvedValue(null);
  userRepository.findByEmail.mockResolvedValue(null);
  password.hash.mockResolvedValue('$2b$10$test-hash');
  userRepository.create.mockResolvedValue({
    user_id: 7,
    school_id: 'SU-0003',
    full_name: 'Test Player',
    email: 'player@example.test',
    role: 'PLAYER',
    password_hash: '$2b$10$test-hash',
  });

  const result = await authService.register({
    school_id: 'SU-0003',
    full_name: 'Test Player',
    email: 'player@example.test',
    password: 'Strong-Pass-7',
    role: 'ADMIN',
  });

  expect(userRepository.create).toHaveBeenCalledWith(expect.objectContaining({
    role: 'PLAYER',
    password_hash: '$2b$10$test-hash',
  }));
  expect(result).toEqual({
    user_id: 7,
    school_id: 'SU-0003',
    full_name: 'Test Player',
    email: 'player@example.test',
    role: 'PLAYER',
  });
  expect(JSON.stringify(result)).not.toContain('password');
});

test('login rejects an invalid password without issuing a token', async () => {
  userRepository.findForLogin.mockResolvedValue({ user_id: 2, password_hash: 'hash' });
  password.matches.mockResolvedValue(false);

  await expect(authService.login({ school_id: 'SU-0002', password: 'wrong' })).rejects.toMatchObject({
    status: 401,
    code: 'INVALID_CREDENTIALS',
  });
  expect(token.issue).not.toHaveBeenCalled();
});

test('login returns a bearer token and sanitized account', async () => {
  userRepository.findForLogin.mockResolvedValue({
    user_id: 3,
    school_id: 'SU-0003',
    full_name: 'Test Host',
    email: 'host@example.test',
    role: 'host',
    password_hash: '$2b$10$hash',
  });
  password.matches.mockResolvedValue(true);
  token.issue.mockReturnValue('signed.jwt.token');

  const result = await authService.login({ school_id: 'SU-0003', password: 'Strong-Pass-7' });

  expect(result).toMatchObject({
    token: 'signed.jwt.token',
    token_type: 'Bearer',
    user: { user_id: 3, role: 'HOST' },
  });
  expect(JSON.stringify(result)).not.toMatch(/password|hash/i);
});
