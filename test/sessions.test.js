const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const app = require('../src/app');
const { Session, User, sequelize } = require('../src/models');

let server;
let baseUrl;
let temporaryUser;
const createdCodes = [];

before(async () => {
  await sequelize.authenticate();
  temporaryUser = await User.create({
    school_id: `TEST-${process.pid}`,
    full_name: 'Temporary Session Test Player',
    email: `session-test-${process.pid}@example.test`,
    role: 'player',
  });
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/sessions`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  for (const code of createdCodes) {
    await Session.destroy({ where: { code } });
  }
  if (temporaryUser) await temporaryUser.destroy();
  await sequelize.close();
});

async function request(path = '', options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  let body = null;
  if (response.status !== 204) {
    const text = await response.text();
    body = text ? JSON.parse(text) : null;
  }
  return { response, body };
}

function jsonBody(value) {
  return {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

function demoUser(schoolId) {
  return { 'X-Demo-User': schoolId };
}

test('session create, read, transition, join/rejoin, and player listing', async () => {
  const invalid = await request('', { method: 'POST', ...jsonBody({ host_id: 999999, question_set_id: 1 }) });
  assert.equal(invalid.response.status, 404);
  assert.equal(invalid.body.error.code, 'HOST_NOT_FOUND');

  const created = await request('', {
    method: 'POST',
    ...jsonBody({ host_id: 1, question_set_id: 1 }),
  });
  assert.equal(created.response.status, 201);
  const session = created.body.session;
  assert.match(session.code, /^[1-9]\d{5}$/);
  assert.equal(session.status, 'waiting');
  createdCodes.push(session.code);

  const read = await request(`/${session.code}`);
  assert.equal(read.response.status, 200);
  assert.equal(read.body.session.code, session.code);

  const noIdentity = await request(`/${session.code}/players`, {
    method: 'POST',
    ...jsonBody({ nickname: 'Ana' }),
  });
  assert.equal(noIdentity.response.status, 401);

  const emptyStart = await request(`/${session.code}`, {
    method: 'PATCH',
    ...jsonBody({ action: 'start' }),
  });
  assert.equal(emptyStart.response.status, 409);
  assert.equal(emptyStart.body.error.code, 'SESSION_NEEDS_PLAYER');

  const names = ['Ana', 'Ben', 'Carla', 'Dan'];
  const schoolIds = ['SU-2024-0001', 'SU-2024-0002', 'SU-2024-0003', 'SU-2024-0004'];
  const joined = [];
  for (let index = 0; index < names.length; index += 1) {
    const result = await request(`/${session.code}/players`, {
      method: 'POST',
      headers: { ...jsonBody({ nickname: names[index] }).headers, ...demoUser(schoolIds[index]) },
      body: JSON.stringify({ nickname: names[index] }),
    });
    assert.equal(result.response.status, 201);
    joined.push(result.body.player);
  }
  assert.deepEqual(joined.map((player) => player.color), ['Red', 'Green', 'Yellow', 'Blue']);

  const rejoined = await request(`/${session.code}/players`, {
    method: 'POST',
    headers: { ...jsonBody({ nickname: 'Ana Again' }).headers, ...demoUser(schoolIds[0]) },
    body: JSON.stringify({ nickname: 'Ana Again' }),
  });
  assert.equal(rejoined.response.status, 200);
  assert.equal(rejoined.body.rejoined, true);
  assert.equal(rejoined.body.player.nickname, 'Ana');
  assert.equal(rejoined.body.player.session_player_id, joined[0].session_player_id);

  const full = await request(`/${session.code}/players`, {
    method: 'POST',
    headers: { ...jsonBody({ nickname: 'Temporary' }).headers, ...demoUser(temporaryUser.school_id) },
    body: JSON.stringify({ nickname: 'Temporary' }),
  });
  assert.equal(full.response.status, 409);
  assert.equal(full.body.error.code, 'SESSION_FULL');

  const players = await request(`/${session.code}/players`);
  assert.equal(players.response.status, 200);
  assert.equal(players.body.players.length, 4);

  const started = await request(`/${session.code}`, {
    method: 'PATCH',
    ...jsonBody({ action: 'start' }),
  });
  assert.equal(started.response.status, 200);
  assert.equal(started.body.session.status, 'playing');
  assert.ok(started.body.session.started_at);

  const newPlayerAfterStart = await request(`/${session.code}/players`, {
    method: 'POST',
    headers: { ...jsonBody({ nickname: 'Late Player' }).headers, ...demoUser(temporaryUser.school_id) },
    body: JSON.stringify({ nickname: 'Late Player' }),
  });
  assert.equal(newPlayerAfterStart.response.status, 409);
  assert.equal(newPlayerAfterStart.body.error.code, 'SESSION_ALREADY_STARTED');

  const closed = await request(`/${session.code}`, {
    method: 'PATCH',
    ...jsonBody({ action: 'close' }),
  });
  assert.equal(closed.response.status, 200);
  assert.equal(closed.body.session.status, 'ended');
  assert.ok(closed.body.session.ended_at);

  const repeatClose = await request(`/${session.code}`, {
    method: 'PATCH',
    ...jsonBody({ action: 'close' }),
  });
  assert.equal(repeatClose.response.status, 200);
  assert.equal(repeatClose.body.session.status, 'ended');

  const rejoinEnded = await request(`/${session.code}/players`, {
    method: 'POST',
    headers: { ...jsonBody({ nickname: 'Ana' }).headers, ...demoUser(schoolIds[0]) },
    body: JSON.stringify({ nickname: 'Ana' }),
  });
  assert.equal(rejoinEnded.response.status, 409);
  assert.equal(rejoinEnded.body.error.code, 'SESSION_ENDED');
});

test('session routes validate codes and reject unknown games', async () => {
  const invalidCode = await request('/abc', { method: 'GET' });
  assert.equal(invalidCode.response.status, 400);

  const missing = await request('/999999', { method: 'GET' });
  assert.equal(missing.response.status, 404);
  assert.equal(missing.body.error.code, 'SESSION_NOT_FOUND');

  const invalidAction = await request('/999999', {
    method: 'PATCH',
    ...jsonBody({ action: 'pause' }),
  });
  assert.equal(invalidAction.response.status, 400);
});
