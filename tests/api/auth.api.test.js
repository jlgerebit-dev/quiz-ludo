const { app, request, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

const DEMO_PASSWORD = 'Aklat-Demo-2026';
let playerToken;
let adminToken;
let adminUserId;
let nextAccount = 10;

function account(overrides = {}) {
  const suffix = String(nextAccount++).padStart(4, '0');
  return {
    school_id: `SU-2099-${suffix}`,
    full_name: 'New Demo Player',
    email: `new-${suffix}@quiz-ludo.test`,
    password: 'Strong-Pass-2026',
    ...overrides,
  };
}

beforeAll(async () => {
  playerToken = await bearer('SU-2024-0001');
  adminToken = await bearer('SU-2099-0005');
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ school_id: 'SU-2099-0005', password: DEMO_PASSWORD });
  adminUserId = login.body.user.user_id;
});

afterAll(() => sequelize.close());

describe('registration and login', () => {
  test('registers a player and ignores a submitted administrator role', async () => {
    const res = await request(app).post('/api/v1/auth/register')
      .send(account({ role: 'ADMIN' }));
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('PLAYER');
    expect(res.text).not.toMatch(/password|hash/i);
  });

  test('rejects malformed school IDs', async () => {
    const res = await request(app).post('/api/v1/auth/register')
      .send(account({ school_id: '!' }));
    expect(res.status).toBe(400);
  });

  test('rejects short full names', async () => {
    const res = await request(app).post('/api/v1/auth/register')
      .send(account({ full_name: 'A' }));
    expect(res.status).toBe(400);
  });

  test('rejects invalid email addresses', async () => {
    const res = await request(app).post('/api/v1/auth/register')
      .send(account({ email: 'not-an-email' }));
    expect(res.status).toBe(400);
  });

  test.each([
    ['short', 'abc'],
    ['without a letter', '12345678'],
    ['without a number', 'abcdefgh'],
    ['over 72 bytes', `A1${'x'.repeat(71)}`],
  ])('rejects a password that is %s', async (_label, password) => {
    const res = await request(app).post('/api/v1/auth/register')
      .send(account({ password }));
    expect(res.status).toBe(400);
  });

  test('rejects a duplicate school ID', async () => {
    const existing = account();
    expect((await request(app).post('/api/v1/auth/register').send(existing)).status).toBe(201);
    const res = await request(app).post('/api/v1/auth/register')
      .send(account({ school_id: existing.school_id }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SCHOOL_ID_TAKEN');
  });

  test('rejects a duplicate email', async () => {
    const existing = account();
    expect((await request(app).post('/api/v1/auth/register').send(existing)).status).toBe(201);
    const res = await request(app).post('/api/v1/auth/register')
      .send(account({ email: existing.email }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('logs in and returns a bearer token without credentials', async () => {
    const res = await request(app).post('/api/v1/auth/login')
      .send({ school_id: 'SU-2024-0001', password: DEMO_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      token_type: 'Bearer',
      expires_in: expect.any(String),
      user: { school_id: 'SU-2024-0001', role: 'PLAYER' },
    });
    expect(res.body.token.split('.')).toHaveLength(3);
    expect(res.text).not.toMatch(/password|hash/i);
  });

  test('wrong password and unknown school ID have the same 401 response', async () => {
    const wrong = await request(app).post('/api/v1/auth/login')
      .send({ school_id: 'SU-2024-0001', password: 'Wrong-Pass-2026' });
    const unknown = await request(app).post('/api/v1/auth/login')
      .send({ school_id: 'SU-2099-9999', password: 'Wrong-Pass-2026' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });
});

describe('identity and authorization', () => {
  test('GET /auth/me returns the current sanitized user', async () => {
    const res = await request(app).get('/api/v1/auth/me')
      .set('Authorization', playerToken);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ school_id: 'SU-2024-0001', role: 'PLAYER' });
    expect(res.text).not.toMatch(/password|hash/i);
  });

  test('requires a bearer token for /auth/me', async () => {
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
  });

  test('rejects malformed and modified tokens', async () => {
    const malformed = await request(app).get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid-token');
    const modified = await request(app).get('/api/v1/auth/me')
      .set('Authorization', `${playerToken}x`);
    expect(malformed.status).toBe(401);
    expect(modified.status).toBe(401);
  });

  test('does not accept the legacy X-Demo-User identity header', async () => {
    const res = await request(app).get('/api/v1/auth/me')
      .set('X-Demo-User', 'SU-2024-0001');
    expect(res.status).toBe(401);
  });

  test('requires authentication for the user administration routes', async () => {
    expect((await request(app).get('/api/v1/users')).status).toBe(401);
  });

  test('prevents players from listing users', async () => {
    const res = await request(app).get('/api/v1/users')
      .set('Authorization', playerToken);
    expect(res.status).toBe(403);
  });

  test('checks role authorization before validating role changes', async () => {
    const res = await request(app).patch('/api/v1/users/not-an-id/role')
      .set('Authorization', playerToken)
      .send({ role: 'INVALID' });
    expect(res.status).toBe(403);
  });

  test('lets administrators list sanitized users', async () => {
    const res = await request(app).get('/api/v1/users')
      .set('Authorization', adminToken);
    expect(res.status).toBe(200);
    expect(res.body.users).toEqual(expect.arrayContaining([
      expect.objectContaining({ school_id: 'SU-2024-0001', role: 'PLAYER' }),
    ]));
    expect(res.text).not.toMatch(/password|hash/i);
  });

  test('lets administrators change another user role', async () => {
    const created = await request(app).post('/api/v1/auth/register').send(account());
    const id = created.body.user.user_id;
    const changed = await request(app).patch(`/api/v1/users/${id}/role`)
      .set('Authorization', adminToken)
      .send({ role: 'HOST' });
    expect(changed.status).toBe(200);
    expect(changed.body.user.role).toBe('HOST');
  });

  test('rejects roles outside the allowed set', async () => {
    const res = await request(app).patch('/api/v1/users/1/role')
      .set('Authorization', adminToken)
      .send({ role: 'OWNER' });
    expect(res.status).toBe(400);
  });

  test('returns not found when an administrator changes a missing account', async () => {
    const res = await request(app).patch('/api/v1/users/999999/role')
      .set('Authorization', adminToken)
      .send({ role: 'HOST' });
    expect(res.status).toBe(404);
  });

  test('prevents administrators from demoting themselves', async () => {
    const res = await request(app).patch(`/api/v1/users/${adminUserId}/role`)
      .set('Authorization', adminToken)
      .send({ role: 'PLAYER' });
    expect(res.status).toBe(409);
  });
});
