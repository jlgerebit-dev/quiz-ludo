const crypto = require('node:crypto');
const { badRequest, conflict, notFound, forbidden } = require('../errors/app-error');
const repository = require('../repositories/gameplay.repository');

const PLAYER_INACTIVITY_MS = 20_000;
const ROLL_TIMEOUT_MS = 12_000;
const START_SQUARE = { Red: 1, Green: 8, Yellow: 15, Blue: 22 };
const SAFE_SQUARES = new Set([1, 8, 15, 22]);

function pointsFor(question, isCorrect, elapsedMs) {
  const limitMs = question.time_limit_sec * 1000;
  return isCorrect && elapsedMs >= 0 && elapsedMs <= limitMs ? 100 : 0;
}

function positionOnRing(color, progress) {
  return ((START_SQUARE[color] - 1 + progress - 1) % 28) + 1;
}

function selectedToken(player, selection) {
  const positions = [player.token_1_pos, player.token_2_pos];
  if (selection === 'auto') {
    const movable = positions
      .map((position, index) => ({ position, index }))
      .filter(({ position }) => position < 28)
      .sort((a, b) => b.position - a.position || a.index - b.index);
    if (!movable.length) throw conflict('NO_MOVABLE_TOKENS', 'Both tokens have already reached home.');
    return movable[0].index + 1;
  }
  const token = selection === 'token_1' || selection === '1' ? 1
    : selection === 'token_2' || selection === '2' ? 2 : null;
  if (!token) throw badRequest('INVALID_TOKEN', 'token must be "auto", "token_1", or "token_2".');
  if (positions[token - 1] === 28) throw conflict('TOKEN_ALREADY_HOME', 'That token has already reached home.');
  return token;
}

function rankLeaderboard(players) {
  const sorted = [...players].sort((a, b) => {
    const aHome = Number(a.token_1_pos === 28) + Number(a.token_2_pos === 28);
    const bHome = Number(b.token_1_pos === 28) + Number(b.token_2_pos === 28);
    return bHome - aHome || b.score - a.score || a.nickname.localeCompare(b.nickname);
  });
  let rank = 0;
  let previousHome = null;
  let previousScore = null;
  let seen = 0;
  return sorted.map((player) => {
    seen += 1;
    const tokensHome = Number(player.token_1_pos === 28) + Number(player.token_2_pos === 28);
    if (tokensHome !== previousHome || player.score !== previousScore) rank = seen;
    previousHome = tokensHome;
    previousScore = player.score;
    return {
      rank,
      session_player_id: player.session_player_id,
      nickname: player.nickname,
      color: player.color,
      score: player.score,
      tokens_home: tokensHome,
      progress: Math.round(((player.token_1_pos + player.token_2_pos) / 56) * 100),
      is_bot: player.is_bot,
    };
  });
}

function randomBotDelay() {
  return 2500 + crypto.randomInt(0, 9001);
}

function parseChoices(question) {
  try {
    const choices = JSON.parse(question.choices_json);
    if (Array.isArray(choices)) return choices;
  } catch (error) {
    throw new Error(`Question ${question.question_id} contains invalid choices_json.`, { cause: error });
  }
  throw new Error(`Question ${question.question_id} choices_json must contain an array.`);
}

function publicQuestion(question, category, index, total, startedAt) {
  const choices = parseChoices(question).map((text, choiceIndex) => ({
    choice_id: choiceIndex,
    text,
  }));
  return {
    question_id: question.question_id,
    position: index + 1,
    total_questions: total,
    question_text: question.question_text,
    category,
    choices,
    time_limit_sec: question.time_limit_sec,
    question_started_at: startedAt,
  };
}

async function loadQuestions(session, transaction) {
  return repository.listQuestions(session.question_set_id, { transaction });
}

async function scheduleBots(session, transaction, now = Date.now()) {
  const players = await repository.listPlayers(session.session_id, { transaction });
  await Promise.all(players
    .filter((player) => player.is_bot)
    .map((player) => player.update({ bot_action_at: now + randomBotDelay() }, { transaction })));
}

async function beginNextQuestion(session, transaction, now = new Date(), lastEvent) {
  const questions = await loadQuestions(session, transaction);
  if (!questions.length) throw conflict('SESSION_NO_QUESTIONS', 'The selected question set has no questions.');
  const nextIndex = (session.current_question_index + 1) % questions.length;
  await session.update({
    current_question_index: nextIndex,
    question_round: session.question_round + 1,
    question_started_at: now,
    round_winner_id: null,
    roll_pending: false,
    roll_deadline: null,
    last_event: lastEvent || `Question ${nextIndex + 1} started.`,
  }, { transaction });
  await scheduleBots(session, transaction, now.getTime());
  return session;
}

async function advanceQuestion(session, currentPosition, transaction) {
  if (session.status !== 'playing') throw conflict('SESSION_NOT_PLAYING', 'The game is not running.');
  const questions = await loadQuestions(session, transaction);
  if (!questions.length) throw conflict('SESSION_NO_QUESTIONS', 'The selected question set has no questions.');
  const nextIndex = (session.current_question_index + 1) % questions.length;
  const expectedPosition = nextIndex + 1;
  if (currentPosition !== expectedPosition) {
    throw conflict('NOT_NEXT_QUESTION', `Only the next question (position ${expectedPosition}) can be selected.`);
  }
  if (session.roll_pending) throw conflict('ROLL_PENDING', 'The round winner must roll before the next question.');

  const currentQuestion = questions[session.current_question_index];
  const expired = Date.now() >= new Date(session.question_started_at).getTime() + currentQuestion.time_limit_sec * 1000;
  if (!expired && session.round_winner_id === null) {
    throw conflict('QUESTION_STILL_ACTIVE', 'Wait for the question timer to finish before advancing.');
  }

  return beginNextQuestion(session, transaction);
}

async function getCurrentQuestion(code) {
  const session = await repository.findSession(code);
  if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');
  if (session.status !== 'playing') throw conflict('SESSION_NOT_PLAYING', 'The game is not running.');
  const questions = await loadQuestions(session);
  const question = questions[session.current_question_index];
  if (!question) throw conflict('QUESTION_NOT_FOUND', 'The current question is unavailable.');
  const questionSet = await repository.findQuestionSet(session.question_set_id);
  return publicQuestion(question, questionSet.category, session.current_question_index, questions.length, session.question_started_at);
}

async function answerCurrentQuestion(code, userId, questionId, choiceId) {
  return repository.transaction(async (transaction) => {
    const session = await repository.findSession(code, { transaction, lock: transaction.LOCK.UPDATE });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');
    if (session.status !== 'playing') throw conflict('SESSION_NOT_PLAYING', 'The game is not running.');

    const player = await repository.findPlayer(session.session_id, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!player || player.is_bot) throw forbidden('Join this game before submitting an answer.');

    const questions = await loadQuestions(session, transaction);
    const question = questions[session.current_question_index];
    if (!question) throw conflict('QUESTION_NOT_FOUND', 'The current question is unavailable.');
    if (question.question_id !== questionId) {
      throw conflict('NOT_CURRENT_QUESTION', 'Answers must name the current question.');
    }
    const choices = parseChoices(question);
    if (!Number.isInteger(choiceId) || choiceId < 0 || choiceId >= choices.length) {
      throw badRequest('INVALID_CHOICE', 'choice_id does not belong to the current question.');
    }
    if (await repository.findAnswer(session.session_id, session.question_round, player.session_player_id, { transaction })) {
      throw conflict('ANSWER_ALREADY_SUBMITTED', 'You have already answered this question.');
    }

    const elapsedMs = Math.max(0, Date.now() - new Date(session.question_started_at).getTime());
    const timely = elapsedMs <= question.time_limit_sec * 1000;
    const isCorrect = timely && choiceId === question.correct_index;
    const awardedPoints = session.round_winner_id === null ? pointsFor(question, isCorrect, elapsedMs) : 0;

    await repository.createAnswer({
      session_id: session.session_id,
      question_id: question.question_id,
      q_index: session.question_round,
      session_player_id: player.session_player_id,
      choice_index: choiceId,
      is_correct: isCorrect,
      response_time_ms: elapsedMs,
    }, { transaction });

    await player.update({
      score: player.score + awardedPoints,
      last_seen: Date.now(),
    }, { transaction });

    if (awardedPoints > 0) {
      await session.update({
        round_winner_id: player.session_player_id,
        roll_pending: true,
        roll_deadline: Date.now() + ROLL_TIMEOUT_MS,
        last_event: `${player.nickname} won the question and may roll.`,
      }, { transaction });
    }

    return {
      accepted: true,
      is_correct: isCorrect,
      points_awarded: awardedPoints,
      round_winner: awardedPoints > 0,
      response_time_ms: elapsedMs,
    };
  });
}

async function moveWinner(session, player, selection, die, transaction) {
  const token = selectedToken(player, selection);
  const previous = token === 1 ? player.token_1_pos : player.token_2_pos;
  const position = Math.min(28, previous + die);
  const updates = token === 1 ? { token_1_pos: position } : { token_2_pos: position };
  const events = [`${player.nickname} rolled ${die} and moved Token ${token}.`];

  if (position === 28 && previous < 28) {
    updates.score = player.score + 200;
    events.push(`${player.nickname} brought a token home and earned 200 points.`);
  }

  const ringSquare = position < 28 ? positionOnRing(player.color, position) : null;
  let captures = 0;
  if (ringSquare !== null && !SAFE_SQUARES.has(ringSquare)) {
    const opponents = await repository.listPlayers(session.session_id, { transaction });
    for (const opponent of opponents) {
      if (opponent.session_player_id === player.session_player_id) continue;
      const opponentPositions = [opponent.token_1_pos, opponent.token_2_pos];
      let opponentToken = 0;
      for (let index = 0; index < opponentPositions.length; index += 1) {
        const progress = opponentPositions[index];
        if (progress > 0 && progress < 28 && positionOnRing(opponent.color, progress) === ringSquare) {
          opponentPositions[index] = 0;
          opponentToken += 1;
        }
      }
      if (opponentToken) {
        captures += opponentToken;
        await opponent.update({
          token_1_pos: opponentPositions[0],
          token_2_pos: opponentPositions[1],
        }, { transaction });
        events.push(`${player.nickname} captured ${opponent.nickname}'s token.`);
      }
    }
  }

  if (captures) updates.score = (updates.score ?? player.score) + captures * 50;
  await player.update(updates, { transaction });
  const hasWon = player.token_1_pos === 28 && player.token_2_pos === 28;
  const endTime = new Date();
  await session.update({
    last_die: die,
    round_winner_id: null,
    roll_pending: false,
    roll_deadline: null,
    last_event: hasWon ? `${player.nickname} brought both tokens home and wins the match!` : events.join(' '),
    ...(hasWon ? { status: 'ended', winner_nickname: player.nickname, ended_at: endTime, question_started_at: null } : {}),
  }, { transaction });
  if (!hasWon) await beginNextQuestion(session, transaction, new Date(), events.join(' '));
  return { player, session, die, token, position, captured: captures, winner: hasWon };
}

async function roll(code, userId, selection = 'auto') {
  return repository.transaction(async (transaction) => {
    const session = await repository.findSession(code, { transaction, lock: transaction.LOCK.UPDATE });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');
    if (session.status !== 'playing') throw conflict('SESSION_NOT_PLAYING', 'The game is not running.');
    if (!session.roll_pending) throw conflict('ROLL_NOT_PENDING', 'No player is waiting to roll.');
    const player = await repository.findPlayer(session.session_id, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!player || player.is_bot) throw forbidden('Join this game before rolling.');
    if (player.session_player_id !== session.round_winner_id) {
      throw forbidden('Only the round winner may roll.');
    }
    const timedOut = session.roll_deadline !== null && session.roll_deadline <= Date.now();
    const tokenSelection = timedOut ? 'auto' : selection;
    const result = await moveWinner(session, player, tokenSelection, crypto.randomInt(1, 7), transaction);
    await player.update({ last_seen: Date.now(), bot_action_at: null }, { transaction });
    return result;
  });
}

async function getLeaderboard(code, limit = 10) {
  const session = await repository.findSession(code);
  if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');
  const players = await repository.listPlayers(session.session_id);
  const answers = await repository.listAnswers(session.session_id);
  const answeredIds = new Set(answers.map((answer) => answer.session_player_id));
  return rankLeaderboard(players).slice(0, limit).map((player) => ({
    ...player,
    completed: !player.is_bot && answeredIds.has(player.session_player_id),
  }));
}

async function answerBotQuestion(session, player, question, transaction, now) {
  if (await repository.findAnswer(session.session_id, session.question_round, player.session_player_id, { transaction })) {
    await player.update({ bot_action_at: null }, { transaction });
    return;
  }
  const choices = parseChoices(question);
  const correct = crypto.randomInt(0, 100) < 60;
  let choiceId = crypto.randomInt(0, choices.length);
  if (correct) choiceId = question.correct_index;
  else if (choiceId === question.correct_index) choiceId = (choiceId + 1) % choices.length;

  const elapsedMs = Math.max(0, now - new Date(session.question_started_at).getTime());
  const isCorrect = elapsedMs <= question.time_limit_sec * 1000 && choiceId === question.correct_index;
  const awardedPoints = session.round_winner_id === null ? pointsFor(question, isCorrect, elapsedMs) : 0;
  await repository.createAnswer({
    session_id: session.session_id,
    question_id: question.question_id,
    q_index: session.question_round,
    session_player_id: player.session_player_id,
    choice_index: choiceId,
    is_correct: isCorrect,
    response_time_ms: elapsedMs,
  }, { transaction });
  await player.update({ score: player.score + awardedPoints, bot_action_at: null }, { transaction });
  if (awardedPoints > 0) {
    await session.update({
      round_winner_id: player.session_player_id,
      roll_pending: true,
      roll_deadline: now + ROLL_TIMEOUT_MS,
      last_event: `${player.nickname} won the question and will roll automatically.`,
    }, { transaction });
  }
}

async function processSessionTimers(sessionId, now = Date.now()) {
  return repository.transaction(async (transaction) => {
    const session = await repository.findSessionById(sessionId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!session || session.status !== 'playing') return;

    const players = await repository.listPlayers(session.session_id, { transaction, lock: transaction.LOCK.UPDATE });
    for (const player of players) {
      if (!player.is_bot && player.last_seen !== null && now - player.last_seen >= PLAYER_INACTIVITY_MS) {
        await player.update({ is_bot: true, bot_action_at: now + randomBotDelay() }, { transaction });
        await session.update({ last_event: `${player.nickname} became inactive; a bot took over.` }, { transaction });
      }
    }

    if (await repository.countHumanPlayers(session.session_id, { transaction }) === 0) {
      await session.update({
        status: 'ended',
        ended_at: new Date(now),
        question_started_at: null,
        roll_pending: false,
        roll_deadline: null,
        last_event: 'The match ended because all human players left.',
      }, { transaction });
      return;
    }

    const questions = await loadQuestions(session, transaction);
    const question = questions[session.current_question_index];
    if (!question) return;

    const bots = players.filter((player) => player.is_bot && player.bot_action_at !== null && player.bot_action_at <= now);
    for (const bot of bots) await answerBotQuestion(session, bot, question, transaction, now);

    if (session.roll_pending && (session.roll_deadline <= now || players.find((p) => p.session_player_id === session.round_winner_id)?.is_bot)) {
      const winner = players.find((p) => p.session_player_id === session.round_winner_id);
      if (winner) await moveWinner(session, winner, 'auto', crypto.randomInt(1, 7), transaction);
      return;
    }

    if (!session.roll_pending && session.round_winner_id === null
      && now >= new Date(session.question_started_at).getTime() + question.time_limit_sec * 1000) {
      await beginNextQuestion(session, transaction, new Date(now));
    }
  });
}

async function processTimers() {
  const sessions = await repository.listActiveSessions();
  for (const session of sessions) await processSessionTimers(session.session_id);
}

module.exports = {
  pointsFor,
  positionOnRing,
  rankLeaderboard,
  getCurrentQuestion,
  answerCurrentQuestion,
  advanceQuestion,
  roll,
  getLeaderboard,
  processSessionTimers,
  processTimers,
};
