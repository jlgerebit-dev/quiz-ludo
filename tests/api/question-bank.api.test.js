const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { app, request, bearer } = require('../setup/helpers');
const { Host, Question, QuestionSet, Session, User, sequelize } = require('../../src/models');
const { removeCoverFile } = require('../../src/utils/upload-files');

const fixture = (...parts) => path.join(__dirname, '..', '..', 'postman', 'fixtures', ...parts);
const validQuestion = {
  question_text: 'Which planet is known as the Red Planet?',
  choices: [
    { text: 'Mars', is_correct: true },
    { text: 'Venus', is_correct: false },
  ],
  time_limit_sec: 15,
};

let hostToken;
let playerToken;
let adminToken;
let questionSetId;
let extraQuestionSetId;
let questionId;
let sessionId;
let coverFileName;
let extraHostUserId;

beforeAll(async () => {
  hostToken = await bearer('SU-2024-0002');
  playerToken = await bearer('SU-2024-0001');
  adminToken = await bearer('SU-2099-0005');
  const created = await request(app)
    .post('/api/v1/question-sets')
    .set('Authorization', hostToken)
    .send({ title: `Question bank tests ${process.pid}`, category: 'Test' });
  expect(created.status).toBe(201);
  questionSetId = created.body.question_set.question_set_id;
});

afterAll(async () => {
  if (sessionId) await Session.destroy({ where: { session_id: sessionId } });
  if (extraQuestionSetId) {
    await Question.destroy({ where: { question_set_id: extraQuestionSetId } });
    await QuestionSet.destroy({ where: { question_set_id: extraQuestionSetId } });
  }
  if (questionSetId) {
    await Question.destroy({ where: { question_set_id: questionSetId } });
    await QuestionSet.destroy({ where: { question_set_id: questionSetId } });
  }
  if (extraHostUserId) {
    await Host.destroy({ where: { user_id: extraHostUserId } });
    await User.destroy({ where: { user_id: extraHostUserId } });
  }
  if (coverFileName) await removeCoverFile(coverFileName);
  await sequelize.close();
});

describe('question-set list', () => {
  test('returns paginated data and metadata with allow-listed sorting', async () => {
    const res = await request(app).get('/api/v1/question-sets?page=2&limit=1&sort=title&order=desc');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta).toMatchObject({
      page: 2,
      limit: 1,
      total: expect.any(Number),
      pages: expect.any(Number),
    });
  });

  test('returns 200 for an empty search', async () => {
    const res = await request(app).get('/api/v1/question-sets?q=%20%20');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(expect.any(Array));
    expect(res.body.meta.total).toBeGreaterThan(0);
  });

  test('rejects a sort field outside the allow-list', async () => {
    const res = await request(app).get('/api/v1/question-sets?sort=title%3Bdrop%20table');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('searches matching title or description', async () => {
    const res = await request(app).get('/api/v1/question-sets?q=sample%20set');
    expect(res.status).toBe(200);
    expect(res.body.data.some((set) => set.title === 'Sample Mixed Bag')).toBe(true);
  });

  test('searches title, category, and description without changing the list shape', async () => {
    const res = await request(app).get('/api/v1/question-sets?q=Philippine%20History');
    expect(res.status).toBe(200);
    expect(res.body.data.some((set) => set.title === 'Philippine History')).toBe(true);
    expect(res.body.meta.page).toBe(1);
  });
});

describe('nested question operations', () => {
  test('eager-loads the owned set with questions and safe choice data', async () => {
    const res = await request(app)
      .get('/api/v1/question-sets/2/questions')
      .set('Authorization', hostToken);
    expect(res.status).toBe(200);
    expect(res.body.question_set.questions).toHaveLength(4);
    expect(res.body.question_set.questions[0].choices.filter((choice) => choice.is_correct)).toHaveLength(1);
    expect(res.text).not.toMatch(/password_hash|scrypt\$/i);
  });

  test('denies a player before accepting a question write', async () => {
    const res = await request(app)
      .post(`/api/v1/question-sets/${questionSetId}/questions`)
      .set('Authorization', playerToken)
      .send(validQuestion);
    expect(res.status).toBe(403);
  });

  test('denies a HOST who does not own the shared sample set', async () => {
    const res = await request(app)
      .get('/api/v1/question-sets/1/questions')
      .set('Authorization', hostToken);
    expect(res.status).toBe(403);
  });

  test('a newly promoted HOST gets an owner profile when creating a set', async () => {
    const registered = await request(app).post('/api/v1/auth/register').send({
      school_id: `SU-2099-${Date.now()}`,
      full_name: 'New Host Test',
      email: `new-host-${process.pid}@quiz-ludo.test`,
      password: 'Strong-Pass-2026',
    });
    expect(registered.status).toBe(201);
    extraHostUserId = registered.body.user.user_id;
    const roleChange = await request(app)
      .patch(`/api/v1/users/${extraHostUserId}/role`)
      .set('Authorization', adminToken)
      .send({ role: 'HOST' });
    expect(roleChange.status).toBe(200);

    const login = await request(app).post('/api/v1/auth/login').send({
      school_id: registered.body.user.school_id,
      password: 'Strong-Pass-2026',
    });
    expect(login.status).toBe(200);
    const created = await request(app)
      .post('/api/v1/question-sets')
      .set('Authorization', `Bearer ${login.body.token}`)
      .send({ title: 'New host owner set' });
    expect(created.status).toBe(201);
    extraQuestionSetId = created.body.question_set.question_set_id;
    expect(await Host.findOne({ where: { user_id: extraHostUserId } })).not.toBeNull();
  });

  test('creates a question with exactly one correct choice and returns choices', async () => {
    const res = await request(app)
      .post(`/api/v1/question-sets/${questionSetId}/questions`)
      .set('Authorization', hostToken)
      .send(validQuestion);
    expect(res.status).toBe(201);
    expect(res.body.question.choices).toEqual(validQuestion.choices);
    expect(res.body.question).not.toHaveProperty('correct_index');
    questionId = res.body.question.question_id;
  });

  test('rejects a question with two correct choices', async () => {
    const res = await request(app)
      .post(`/api/v1/question-sets/${questionSetId}/questions`)
      .set('Authorization', hostToken)
      .send({
        ...validQuestion,
        choices: [
          { text: 'Mars', is_correct: true },
          { text: 'Venus', is_correct: true },
        ],
      });
    expect(res.status).toBe(400);
  });

  test('updates a question and its correct answer transactionally', async () => {
    const res = await request(app)
      .patch(`/api/v1/question-sets/${questionSetId}/questions/${questionId}`)
      .set('Authorization', hostToken)
      .send({
        choices: [
          { text: 'Mars', is_correct: false },
          { text: 'Jupiter', is_correct: true },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.question.choices[1]).toEqual({ text: 'Jupiter', is_correct: true });
  });

  test('deletes an owned question', async () => {
    const res = await request(app)
      .delete(`/api/v1/question-sets/${questionSetId}/questions/${questionId}`)
      .set('Authorization', hostToken);
    expect(res.status).toBe(204);
    questionId = null;
  });
});

describe('question-set covers and frozen sets', () => {
  test('accepts a real PNG and serves it from /uploads', async () => {
    const res = await request(app)
      .put(`/api/v1/question-sets/${questionSetId}/cover`)
      .set('Authorization', hostToken)
      .attach('cover', fixture('cover.png'));
    expect(res.status).toBe(200);
    expect(res.body.question_set.cover_url).toMatch(/^\/uploads\/covers\/set-/);
    coverFileName = path.basename(res.body.question_set.cover_url);

    const image = await request(app).get(res.body.question_set.cover_url);
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toMatch(/^image\/png/);
  });

  test('rejects a non-image upload', async () => {
    const res = await request(app)
      .put(`/api/v1/question-sets/${questionSetId}/cover`)
      .set('Authorization', hostToken)
      .attach('cover', fixture('not-a-picture.txt'));
    expect(res.status).toBe(400);
  });

  test('rejects content that only claims to be a PNG', async () => {
    const res = await request(app)
      .put(`/api/v1/question-sets/${questionSetId}/cover`)
      .set('Authorization', hostToken)
      .attach('cover', fixture('not-a-picture.txt'), { contentType: 'image/png' });
    expect(res.status).toBe(400);
  });

  test('rejects uploads larger than 1 MB', async () => {
    const largeFile = path.join(os.tmpdir(), `quiz-ludo-cover-too-large-${process.pid}.png`);
    await fs.writeFile(largeFile, Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(1024 * 1024),
    ]));
    try {
      const res = await request(app)
        .put(`/api/v1/question-sets/${questionSetId}/cover`)
        .set('Authorization', hostToken)
        .attach('cover', largeFile);
      expect(res.status).toBe(413);
    } finally {
      await fs.unlink(largeFile);
    }
  });

  test('freezes an owned set as soon as a game references it', async () => {
    const question = await request(app)
      .post(`/api/v1/question-sets/${questionSetId}/questions`)
      .set('Authorization', hostToken)
      .send(validQuestion);
    expect(question.status).toBe(201);
    questionId = question.body.question.question_id;

    const created = await request(app)
      .post('/api/v1/sessions')
      .send({ host_id: 1, question_set_id: questionSetId });
    expect(created.status).toBe(201);
    sessionId = created.body.session.session_id;

    const updateSet = await request(app)
      .patch(`/api/v1/question-sets/${questionSetId}`)
      .send({ title: 'Cannot edit a set in use' });
    expect(updateSet.status).toBe(409);

    const updateQuestion = await request(app)
      .patch(`/api/v1/question-sets/${questionSetId}/questions/${questionId}`)
      .set('Authorization', hostToken)
      .send({ question_text: 'Cannot update after use' });
    expect(updateQuestion.status).toBe(409);

    const deleteQuestion = await request(app)
      .delete(`/api/v1/question-sets/${questionSetId}/questions/${questionId}`)
      .set('Authorization', hostToken);
    expect(deleteQuestion.status).toBe(409);

    const deleteSet = await request(app).delete(`/api/v1/question-sets/${questionSetId}`);
    expect(deleteSet.status).toBe(409);

    const updateCover = await request(app)
      .put(`/api/v1/question-sets/${questionSetId}/cover`)
      .set('Authorization', hostToken)
      .attach('cover', fixture('cover.png'));
    expect(updateCover.status).toBe(409);
  });
});
