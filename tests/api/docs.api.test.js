// HTTP tests of the Week 15 documentation endpoints.
const { app, request } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

afterAll(() => sequelize.close());

test('GET /openapi.json is an OpenAPI 3 document with the package version', async () => {
  const res = await request(app).get('/api/v1/openapi.json');
  expect(res.status).toBe(200);
  expect(res.body.openapi).toMatch(/^3\./);
  expect(res.body.info.version).toBe(require('../../package.json').version);
});

test('every documented operation has a summary and at least one response', async () => {
  const { body } = await request(app).get('/api/v1/openapi.json');
  const operations = Object.entries(body.paths).flatMap(([url, item]) => Object.entries(item)
    .filter(([verb]) => ['get', 'post', 'put', 'patch', 'delete'].includes(verb))
    .map(([verb, op]) => ({ name: `${verb.toUpperCase()} ${url}`, op })));
  expect(operations.length).toBeGreaterThanOrEqual(30);
  operations.forEach(({ name, op }) => {
    expect({ name, summary: Boolean(op.summary) }).toEqual({ name, summary: true });
    expect(op.tags).toEqual(expect.arrayContaining([expect.any(String)]));
    expect(Object.keys(op.responses || {}).length).toBeGreaterThan(0);
  });
  expect(body.paths).toEqual(expect.objectContaining({
    '/health': expect.any(Object),
    '/game-info': expect.any(Object),
    '/results': expect.any(Object),
    '/auth/register': expect.any(Object),
    '/auth/login': expect.any(Object),
    '/auth/me': expect.any(Object),
    '/users': expect.any(Object),
    '/users/{id}/role': expect.any(Object),
    '/question-sets': expect.any(Object),
    '/question-sets/{id}': expect.any(Object),
    '/question-sets/{id}/questions': expect.any(Object),
    '/question-sets/{id}/questions/{questionId}': expect.any(Object),
    '/question-sets/{id}/cover': expect.any(Object),
    '/sessions': expect.any(Object),
    '/sessions/{code}': expect.any(Object),
    '/sessions/{code}/players': expect.any(Object),
    '/sessions/{code}/players/me': expect.any(Object),
    '/sessions/{code}/players/heartbeat': expect.any(Object),
    '/sessions/{code}/question': expect.any(Object),
    '/sessions/{code}/answers': expect.any(Object),
    '/sessions/{code}/roll': expect.any(Object),
    '/sessions/{code}/leaderboard': expect.any(Object),
    '/openapi.json': expect.any(Object),
    '/docs/': expect.any(Object),
  }));
});

test('GET /docs/ shows Swagger UI', async () => {
  const res = await request(app).get('/api/v1/docs/');
  expect(res.status).toBe(200);
  expect(res.text).toMatch(/swagger/i);
  const csp = res.headers['content-security-policy'];
  expect(csp).toContain("script-src 'self'");
  expect(csp).not.toMatch(/script-src\s[^;]*unsafe-inline/);
  expect(csp).toContain("style-src 'self' https: 'unsafe-inline'");
  const asset = await request(app).get('/api/v1/docs/swagger-ui-bundle.js');
  expect(asset.status).toBe(200);
});

test('the OpenAPI document describes the API auth schemes and public response/error schemas', async () => {
  const { body } = await request(app).get('/api/v1/openapi.json');
  expect(body.components.securitySchemes).toMatchObject({
    bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    hubKey: { type: 'apiKey', in: 'header', name: 'X-Hub-Key' },
  });
  expect(body.components.schemas).toEqual(expect.objectContaining({
    ErrorEnvelope: expect.any(Object),
    User: expect.any(Object),
    QuestionSet: expect.any(Object),
    Session: expect.any(Object),
    SessionPlayer: expect.any(Object),
  }));
  expect(body.paths['/sessions/{code}/answers'].post.security).toEqual([{ bearerAuth: [] }]);
  expect(body.paths['/results'].get.security).toEqual([{ hubKey: [] }]);
});
