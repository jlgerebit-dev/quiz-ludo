const crypto = require('node:crypto');
const { app, request, bearer } = require('../setup/helpers');
const { Session, SessionPlayer, sequelize } = require('../../src/models');
const gameplayService = require('../../src/services/gameplay.service');

let playerToken;
let secondPlayerToken;
let thirdPlayerToken;
const sessionCodes = [];

beforeAll(async () => {
  playerToken = await bearer('SU-2024-0001');
  secondPlayerToken = await bearer('SU-2024-0002');
  thirdPlayerToken = await bearer('SU-2024-0003');
});

afterAll(async () => {
  if (sessionCodes.length) await Session.destroy({ where: { code: sessionCodes } });
  await sequelize.close();
});

test('plays a timed question round, rolls, lists the leaderboard, and reports a completed player', async () => {
  const since = new Date(Date.now() - 1000).toISOString();
  const created = await request(app).post('/api/v1/sessions')
    .send({ host_id: 1, question_set_id: 1 });
  expect(created.status).toBe(201);
  const sessionCode = created.body.session.code;
  sessionCodes.push(sessionCode);

  const joined = await request(app).post(`/api/v1/sessions/${sessionCode}/players`)
    .set('Authorization', playerToken)
    .send({ nickname: 'Ana Test' });
  expect(joined.status).toBe(201);

  const secondJoined = await request(app).post(`/api/v1/sessions/${sessionCode}/players`)
    .set('Authorization', secondPlayerToken)
    .send({ nickname: 'Ben Test' });
  expect(secondJoined.status).toBe(201);

  const started = await request(app).patch(`/api/v1/sessions/${sessionCode}`)
    .send({ action: 'start' });
  expect(started.status).toBe(200);
  expect(started.body.session.current_position).toBe(1);
  expect(started.body.session.question_started_at).toBeTruthy();

  const heartbeat = await request(app).post(`/api/v1/sessions/${sessionCode}/players/heartbeat`)
    .set('Authorization', playerToken);
  expect(heartbeat.status).toBe(200);

  const seats = await request(app).get(`/api/v1/sessions/${sessionCode}/players`);
  expect(seats.body.players).toHaveLength(4);
  expect(seats.body.players.filter((seat) => seat.is_bot)).toHaveLength(2);

  const question = await request(app).get(`/api/v1/sessions/${sessionCode}/question`);
  expect(question.status).toBe(200);
  expect(question.body.question).toMatchObject({
    position: 1,
    category: 'General',
    question_text: expect.any(String),
  });
  expect(question.body.question.choices).toHaveLength(4);
  expect(JSON.stringify(question.body.question)).not.toMatch(/is_correct|correct_index/);

  const invalidChoice = await request(app).post(`/api/v1/sessions/${sessionCode}/answers`)
    .set('Authorization', playerToken)
    .send({ question_id: question.body.question.question_id, choice_id: 4 });
  expect(invalidChoice.status).toBe(400);

  const wrongPlayer = await request(app).post(`/api/v1/sessions/${sessionCode}/answers`)
    .set('Authorization', thirdPlayerToken)
    .send({ question_id: question.body.question.question_id, choice_id: 0 });
  expect(wrongPlayer.status).toBe(403);

  const wrongPosition = await request(app).patch(`/api/v1/sessions/${sessionCode}`)
    .send({ current_position: 3 });
  expect(wrongPosition.status).toBe(409);
  expect(wrongPosition.body.error.code).toBe('NOT_NEXT_QUESTION');

  const activeQuestion = await request(app).patch(`/api/v1/sessions/${sessionCode}`)
    .send({ current_position: 2 });
  expect(activeQuestion.status).toBe(409);
  expect(activeQuestion.body.error.code).toBe('QUESTION_STILL_ACTIVE');

  const staleQuestion = await request(app).post(`/api/v1/sessions/${sessionCode}/answers`)
    .set('Authorization', playerToken)
    .send({ question_id: question.body.question.question_id + 1, choice_id: 0 });
  expect(staleQuestion.status).toBe(409);
  expect(staleQuestion.body.error.code).toBe('NOT_CURRENT_QUESTION');

  const clientTiming = await request(app).post(`/api/v1/sessions/${sessionCode}/answers`)
    .set('Authorization', playerToken)
    .send({ question_id: question.body.question.question_id, choice_id: 0, elapsed_ms: 0 });
  expect(clientTiming.status).toBe(400);

  const concurrentAnswers = await Promise.all([1, 2].map(() =>
    request(app).post(`/api/v1/sessions/${sessionCode}/answers`)
      .set('Authorization', playerToken)
      .send({ question_id: question.body.question.question_id, choice_id: 0 })));
  const answer = concurrentAnswers.find((result) => result.status === 201);
  const duplicate = concurrentAnswers.find((result) => result.status === 409);
  expect(answer).toBeDefined();
  expect(duplicate).toBeDefined();
  expect(answer.status).toBe(201);
  expect(answer.body.answer).toMatchObject({
    accepted: true,
    is_correct: true,
    points_awarded: 100,
    round_winner: true,
  });

  expect(duplicate.body.error.code).toBe('ANSWER_ALREADY_SUBMITTED');

  const laterCorrect = await request(app).post(`/api/v1/sessions/${sessionCode}/answers`)
    .set('Authorization', secondPlayerToken)
    .send({ question_id: question.body.question.question_id, choice_id: 0 });
  expect(laterCorrect.status).toBe(201);
  expect(laterCorrect.body.answer.points_awarded).toBe(0);

  const nonWinnerRoll = await request(app).post(`/api/v1/sessions/${sessionCode}/roll`)
    .set('Authorization', secondPlayerToken)
    .send({ token: 'auto' });
  expect(nonWinnerRoll.status).toBe(403);

  const seatsBeforeRoll = await SessionPlayer.findAll({
    where: { session_id: created.body.session.session_id },
  });
  await seatsBeforeRoll.find((seat) => seat.nickname === 'Ana Test').update({ token_1_pos: 1 });
  await seatsBeforeRoll.find((seat) => seat.nickname === 'Ben Test').update({ token_1_pos: 23 });
  await Session.update({ roll_deadline: Date.now() - 1 }, { where: { code: sessionCode } });
  const randomInt = jest.spyOn(crypto, 'randomInt')
    .mockImplementation((min, max) => (min === 1 && max === 7 ? 1 : 1000));

  const rolled = await request(app).post(`/api/v1/sessions/${sessionCode}/roll`)
    .set('Authorization', playerToken)
    .send({ token: 'token_2' });
  expect(rolled.status).toBe(200);
  expect(rolled.body.roll.die).toBe(1);
  expect(rolled.body.roll.token).toBe(1);
  expect(rolled.body.roll.captured).toBe(1);
  expect(rolled.body.roll.position).toBe(2);
  expect(rolled.body.roll.session.current_position).toBe(2);
  const capturedPlayer = await SessionPlayer.findOne({ where: { nickname: 'Ben Test', session_id: created.body.session.session_id } });
  expect(capturedPlayer.token_1_pos).toBe(0);

  const secondQuestion = await request(app).get(`/api/v1/sessions/${sessionCode}/question`);
  expect(secondQuestion.body.question.position).toBe(2);
  const sessionRow = await Session.findOne({ where: { code: sessionCode } });
  await sessionRow.update({
    current_question_index: 5,
    question_round: 5,
    question_started_at: new Date(Date.now() - 60_000),
  });
  const cycled = await request(app).patch(`/api/v1/sessions/${sessionCode}`)
    .send({ current_position: 1 });
  expect(cycled.status).toBe(200);
  expect(cycled.body.session.current_position).toBe(1);
  const repeatedQuestion = await request(app).get(`/api/v1/sessions/${sessionCode}/question`);
  expect(repeatedQuestion.body.question.position).toBe(1);
  expect(repeatedQuestion.body.question.question_id).toBe(question.body.question.question_id);

  const repeatedAnswer = await request(app).post(`/api/v1/sessions/${sessionCode}/answers`)
    .set('Authorization', playerToken)
    .send({ question_id: repeatedQuestion.body.question.question_id, choice_id: 0 });
  expect(repeatedAnswer.status).toBe(201);
  expect(repeatedAnswer.body.answer.points_awarded).toBe(100);
  const homebound = await SessionPlayer.findOne({
    where: { nickname: 'Ana Test', session_id: created.body.session.session_id },
  });
  await homebound.update({ token_1_pos: 27, token_2_pos: 28 });
  const winningRoll = await request(app).post(`/api/v1/sessions/${sessionCode}/roll`)
    .set('Authorization', playerToken)
    .send({ token: 'token_1' });
  randomInt.mockRestore();
  expect(winningRoll.status).toBe(200);
  expect(winningRoll.body.roll.die).toBe(1);
  expect(winningRoll.body.roll.winner).toBe(true);
  expect(winningRoll.body.roll.session.winner_nickname).toBe('Ana Test');

  const leaderboard = await request(app).get(`/api/v1/sessions/${sessionCode}/leaderboard?limit=2`);
  expect(leaderboard.status).toBe(200);
  expect(leaderboard.body.leaderboard).toHaveLength(2);
  expect(leaderboard.body.leaderboard[0].nickname).toBe('Ana Test');

  const closed = await request(app).patch(`/api/v1/sessions/${sessionCode}`)
    .send({ action: 'close' });
  expect(closed.status).toBe(200);
  expect(closed.body.session.status).toBe('ended');
  expect(closed.body.session.winner_nickname).toBe('Ana Test');

  const results = await request(app).get(`/api/v1/results?since=${encodeURIComponent(since)}`)
    .set('X-Hub-Key', process.env.HUB_API_KEY);
  expect(results.status).toBe(200);
  const played = results.body.results.find((game) => game.session_code === sessionCode);
  expect(played).toBeDefined();
  expect(played.players.find((player) => player.nickname === 'Ana Test').completed).toBe(true);

  const persistedPlayers = await SessionPlayer.findAll({ where: { session_id: created.body.session.session_id } });
  expect(persistedPlayers.find((player) => player.nickname === 'Ana Test').score).toBe(450);
});

test('a human leaving gives the seat to a bot and ends the match when nobody remains', async () => {
  const created = await request(app).post('/api/v1/sessions')
    .send({ host_id: 1, question_set_id: 1 });
  const code = created.body.session.code;
  sessionCodes.push(code);
  const joined = await request(app).post(`/api/v1/sessions/${code}/players`)
    .set('Authorization', playerToken)
    .send({ nickname: 'Leaver' });
  expect(joined.status).toBe(201);
  expect((await request(app).patch(`/api/v1/sessions/${code}`).send({ action: 'start' })).status).toBe(200);

  const left = await request(app).delete(`/api/v1/sessions/${code}/players/me`)
    .set('Authorization', playerToken);
  expect(left.status).toBe(200);
  expect(left.body.player.is_bot).toBe(true);
  expect(left.body.session.status).toBe('ended');
  expect(left.body.session.winner_nickname).toBeNull();
});

test('simultaneous correct answers award one round win only', async () => {
  const created = await request(app).post('/api/v1/sessions')
    .send({ host_id: 1, question_set_id: 1 });
  const code = created.body.session.code;
  sessionCodes.push(code);
  await request(app).post(`/api/v1/sessions/${code}/players`)
    .set('Authorization', playerToken)
    .send({ nickname: 'Fast Ana' });
  await request(app).post(`/api/v1/sessions/${code}/players`)
    .set('Authorization', secondPlayerToken)
    .send({ nickname: 'Fast Carla' });
  await request(app).patch(`/api/v1/sessions/${code}`).send({ action: 'start' });
  const question = await request(app).get(`/api/v1/sessions/${code}/question`);

  const responses = await Promise.all([playerToken, secondPlayerToken].map((token) =>
    request(app).post(`/api/v1/sessions/${code}/answers`)
      .set('Authorization', token)
      .send({ question_id: question.body.question.question_id, choice_id: 0 })));

  expect(responses.map((response) => response.status)).toEqual([201, 201]);
  expect(responses.map((response) => response.body.answer.points_awarded).sort()).toEqual([0, 100]);
  expect(responses.filter((response) => response.body.answer.round_winner)).toHaveLength(1);
  await request(app).patch(`/api/v1/sessions/${code}`).send({ action: 'close' });
});

test('20 seconds of inactivity hands the final human seat to a bot and ends the game', async () => {
  const created = await request(app).post('/api/v1/sessions')
    .send({ host_id: 1, question_set_id: 1 });
  const code = created.body.session.code;
  sessionCodes.push(code);
  await request(app).post(`/api/v1/sessions/${code}/players`)
    .set('Authorization', secondPlayerToken)
    .send({ nickname: 'Inactive' });
  await request(app).patch(`/api/v1/sessions/${code}`).send({ action: 'start' });

  const session = await Session.findOne({ where: { code } });
  const player = await SessionPlayer.findOne({
    where: { session_id: session.session_id, nickname: 'Inactive' },
  });
  await gameplayService.processSessionTimers(session.session_id, player.last_seen + 20_001);

  await session.reload();
  await player.reload();
  expect(player.is_bot).toBe(true);
  expect(session.status).toBe('ended');
  expect(session.winner_nickname).toBeNull();
});
