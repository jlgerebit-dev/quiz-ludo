jest.mock('../../src/repositories/user.repository', () => ({
  findAll: jest.fn(),
  findById: jest.fn(),
  update: jest.fn(),
}));

const userRepository = require('../../src/repositories/user.repository');
const usersService = require('../../src/services/users.service');

beforeEach(() => jest.clearAllMocks());

test('list returns sanitized accounts', async () => {
  userRepository.findAll.mockResolvedValue([{
    user_id: 1,
    school_id: 'SU-0001',
    full_name: 'Demo Player',
    email: 'player@example.test',
    role: 'player',
    password_hash: '$2b$10$secret',
  }]);

  const result = await usersService.list();
  expect(result).toEqual([expect.objectContaining({ role: 'PLAYER' })]);
  expect(JSON.stringify(result)).not.toMatch(/password|hash/i);
});

test('changeRole returns not found for a missing user', async () => {
  userRepository.findById.mockResolvedValue(null);
  await expect(usersService.changeRole(99, 'HOST', 1)).rejects.toMatchObject({
    status: 404,
    code: 'USER_NOT_FOUND',
  });
});

test('an administrator cannot demote their own account', async () => {
  userRepository.findById.mockResolvedValue({ user_id: 4, role: 'ADMIN' });
  await expect(usersService.changeRole(4, 'PLAYER', 4)).rejects.toMatchObject({
    status: 409,
    code: 'SELF_ROLE_CHANGE',
  });
  expect(userRepository.update).not.toHaveBeenCalled();
});

test('changeRole updates another account and returns its safe fields', async () => {
  const account = {
    user_id: 5,
    school_id: 'SU-0005',
    full_name: 'Demo Player',
    email: 'player@example.test',
    role: 'PLAYER',
    password_hash: '$2b$10$secret',
  };
  userRepository.findById.mockResolvedValue(account);
  userRepository.update.mockImplementation(async (user, changes) => Object.assign(user, changes));

  const result = await usersService.changeRole(5, 'HOST', 4);
  expect(userRepository.update).toHaveBeenCalledWith(account, { role: 'HOST' });
  expect(result).toMatchObject({ user_id: 5, role: 'HOST' });
  expect(JSON.stringify(result)).not.toMatch(/password|hash/i);
});
