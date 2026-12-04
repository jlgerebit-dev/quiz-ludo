const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const app = require('../src/app');
const env = require('../src/config/env');
const { QuestionSet, sequelize } = require('../src/models');

let server;
let baseUrl;

before(async () => {
  await sequelize.authenticate();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/question-sets`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await sequelize.close();
});

async function request(path = '', options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = response.status === 204 ? null : await response.json();
  return { response, body };
}

test('question-set CRUD works without authentication and validates requests', async () => {
  let questionSetId;

  try {
    const listed = await request();
    assert.equal(listed.response.status, 200);
    assert.ok(Array.isArray(listed.body.data));
    assert.equal(listed.body.meta.page, 1);
    assert.ok(listed.body.meta.total >= listed.body.data.length);

    const created = await request('', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: `API test set ${process.pid}`,
        description: 'Created by the question-set API test.',
      }),
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.question_set.category, 'General');
    questionSetId = created.body.question_set.question_set_id;

    const read = await request(`/${questionSetId}`);
    assert.equal(read.response.status, 200);
    assert.equal(read.body.question_set.title, `API test set ${process.pid}`);

    const updated = await request(`/${questionSetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'History', description: null }),
    });
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.question_set.category, 'History');
    assert.equal(updated.body.question_set.description, null);

    const emptyPatch = await request(`/${questionSetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(emptyPatch.response.status, 400);
    assert.equal(emptyPatch.body.error.code, 'VALIDATION_FAILED');

    const missing = await request('/2147483647');
    assert.equal(missing.response.status, 404);
    assert.equal(missing.body.error.code, 'QUESTION_SET_NOT_FOUND');

    const invalidId = await request('/not-an-id');
    assert.equal(invalidId.response.status, 400);

    const oversizedId = await request('/2147483648');
    assert.equal(oversizedId.response.status, 400);

    const deleted = await request(`/${questionSetId}`, { method: 'DELETE' });
    assert.equal(deleted.response.status, 204);
    questionSetId = undefined;

    const deletedRead = await request(`/${created.body.question_set.question_set_id}`);
    assert.equal(deletedRead.response.status, 404);
  } finally {
    if (questionSetId) {
      await QuestionSet.destroy({ where: { question_set_id: questionSetId } });
    }
  }
});

test('existing Hub endpoints remain available', async () => {
  const health = await request('/../health');
  assert.equal(health.response.status, 200);
  assert.equal(health.body.database, 'up');

  const noKey = await request('/../results');
  assert.equal(noKey.response.status, 401);

  const results = await request('/../results', {
    headers: { 'X-Hub-Key': env.hubApiKey },
  });
  assert.equal(results.response.status, 200);
  assert.ok(Array.isArray(results.body.results));
});
