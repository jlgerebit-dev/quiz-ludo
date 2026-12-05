const crypto = require('node:crypto');
const { UniqueConstraintError } = require('sequelize');
const { badRequest, conflict, forbidden, notFound } = require('../errors/app-error');
const sessionsRepository = require('../repositories/sessions.repository');

const PLAYER_COLORS = ['Red', 'Green', 'Yellow', 'Blue'];
const MAX_PLAYERS = 4;
const CODE_ATTEMPTS = 5;

function botAnswerDelay() {
  return 2500 + crypto.randomInt(0, 9001);
}

function nextBotNickname(color, usedNicknames) {
  const base = `Bot ${color}`;
  if (!usedNicknames.has(base.toLowerCase())) return base;
  for (let suffix = 2; suffix <= MAX_PLAYERS + 1; suffix += 1) {
    const candidate = `${base} ${suffix}`;
    if (!usedNicknames.has(candidate.toLowerCase())) return candidate;
  }
  throw conflict('BOT_SEAT_UNAVAILABLE', 'Could not allocate a bot seat nickname.');
}

function isSessionCodeCollision(error) {
  return error instanceof UniqueConstraintError
    && error.parent?.constraint === 'uq_sessions_code';
}

async function create(attributes) {
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
    const code = String(crypto.randomInt(100000, 1000000));
    try {
      return await sessionsRepository.transaction(async (transaction) => {
        if (!(await sessionsRepository.findHostById(attributes.host_id, { transaction }))) {
          throw notFound('HOST_NOT_FOUND', 'Host not found.');
        }
        if (!(await sessionsRepository.findQuestionSetById(attributes.question_set_id, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        }))) {
          throw notFound('QUESTION_SET_NOT_FOUND', 'Question set not found.');
        }

        return sessionsRepository.create({
          ...attributes,
          code,
          status: 'waiting',
          current_question_index: 0,
        }, { transaction });
      });
    } catch (error) {
      if (!isSessionCodeCollision(error)) throw error;
    }
  }

  throw conflict('SESSION_CODE_UNAVAILABLE', 'Could not allocate a unique game code. Try again.');
}

async function get(code) {
  const session = await sessionsRepository.findByCode(code);
  if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');
  return session;
}

async function listPlayers(code) {
  const session = await get(code);
  return sessionsRepository.listPlayers(session.session_id);
}

async function changeStatus(code, action, currentPosition) {
  return sessionsRepository.transaction(async (transaction) => {
    const session = await sessionsRepository.findByCode(code, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');

    if (action === 'start') {
      if (session.status === 'playing') return session;
      if (session.status !== 'waiting') {
        throw conflict('SESSION_CANNOT_START', 'Only a waiting game can be started.');
      }

      const players = await sessionsRepository.listPlayers(session.session_id, { transaction });
      if (players.length === 0) {
        throw conflict('SESSION_NEEDS_PLAYER', 'At least one player must join before the game starts.');
      }

      const questions = await sessionsRepository.listQuestions(session.question_set_id, { transaction });
      if (questions.length === 0) {
        throw conflict('SESSION_NO_QUESTIONS', 'The selected question set has no questions.');
      }

      const usedColors = new Set(players.map((player) => player.color));
      const usedNicknames = new Set(players.map((player) => player.nickname.toLowerCase()));
      for (const color of PLAYER_COLORS) {
        if (usedColors.has(color)) continue;
        const player = await sessionsRepository.createPlayer({
          session_id: session.session_id,
          user_id: null,
          nickname: nextBotNickname(color, usedNicknames),
          color,
          is_bot: true,
          last_seen: null,
          bot_action_at: Date.now() + botAnswerDelay(),
        }, { transaction });
        usedColors.add(player.color);
        usedNicknames.add(player.nickname.toLowerCase());
      }

      const now = new Date();
      await session.update({
        status: 'playing',
        current_question_index: 0,
        question_round: 0,
        question_started_at: now,
        round_winner_id: null,
        roll_pending: false,
        roll_deadline: null,
        started_at: now,
        last_event: 'The match has started.',
      }, { transaction });
      return session;
    }

    if (currentPosition !== undefined) {
      const { advanceQuestion } = require('./gameplay.service');
      return advanceQuestion(session, currentPosition, transaction);
    }

    if (session.status === 'ended') return session;
    return session.update({
      status: 'ended',
      ended_at: new Date(),
      question_started_at: null,
      roll_pending: false,
      roll_deadline: null,
      last_event: 'The host ended the match.',
    }, { transaction });
  });
}

async function join(code, userId, nickname) {
  return sessionsRepository.transaction(async (transaction) => {
    const session = await sessionsRepository.findByCode(code, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');
    if (session.status === 'ended') {
      throw conflict('SESSION_ENDED', 'This game has already ended.');
    }

    const existing = await sessionsRepository.findPlayer(session.session_id, userId, { transaction });
    if (existing) {
      if (existing.is_bot) throw conflict('PLAYER_REPLACED_BY_BOT', 'A bot has taken over this player seat.');
      await existing.update({ last_seen: Date.now() }, { transaction });
      return { player: existing, rejoined: true };
    }

    if (session.status !== 'waiting') {
      throw conflict('SESSION_ALREADY_STARTED', 'New players cannot join after the game starts.');
    }

    const players = await sessionsRepository.listPlayers(session.session_id, { transaction });
    if (players.length >= MAX_PLAYERS) {
      throw conflict('SESSION_FULL', 'This game already has the maximum of four players.');
    }
    if (players.some((player) => player.nickname.toLowerCase() === nickname.toLowerCase())) {
      throw conflict('NICKNAME_TAKEN', 'That nickname is already used in this game.');
    }

    const usedColors = new Set(players.map((player) => player.color));
    const color = PLAYER_COLORS.find((candidate) => !usedColors.has(candidate));
    if (!color) throw conflict('SESSION_FULL', 'This game already has the maximum of four players.');

    const player = await sessionsRepository.createPlayer(
      {
        session_id: session.session_id,
        user_id: userId,
        nickname,
        color,
        last_seen: Date.now(),
        is_bot: false,
      },
      { transaction }
    );
    return { player, rejoined: false };
  });
}

async function leave(code, userId) {
  return sessionsRepository.transaction(async (transaction) => {
    const session = await sessionsRepository.findByCode(code, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');
    if (session.status !== 'playing') {
      throw conflict('SESSION_NOT_PLAYING', 'Only a player in a running game can leave their seat.');
    }

    const player = await sessionsRepository.findPlayer(session.session_id, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!player || player.is_bot) throw notFound('PLAYER_NOT_FOUND', 'Player seat not found.');
    await player.update({ is_bot: true, bot_action_at: Date.now() + botAnswerDelay() }, { transaction });

    const remainingHumans = await sessionsRepository.countHumanPlayers(session.session_id, { transaction });
    if (remainingHumans === 0) {
      await session.update({
        status: 'ended',
        ended_at: new Date(),
        question_started_at: null,
        roll_pending: false,
        roll_deadline: null,
        last_event: 'The match ended because all human players left.',
      }, { transaction });
    } else {
      await session.update({ last_event: `${player.nickname} left; a bot took over their seat.` }, { transaction });
    }

    return { player, session };
  });
}

async function heartbeat(code, userId) {
  return sessionsRepository.transaction(async (transaction) => {
    const session = await sessionsRepository.findByCode(code, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game not found.');
    if (session.status !== 'playing') {
      throw conflict('SESSION_NOT_PLAYING', 'Only a player in a running game can send a heartbeat.');
    }

    const player = await sessionsRepository.findPlayer(session.session_id, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!player || player.is_bot) throw forbidden('This player seat is not controlled by a human.');
    await player.update({ last_seen: Date.now() }, { transaction });
    return player;
  });
}

function validateJoinIdentity(user) {
  if (!user || !Number.isInteger(user.user_id)) {
    throw badRequest('INVALID_PLAYER', 'A valid demo user is required to join this game.');
  }
}

module.exports = {
  create, get, listPlayers, changeStatus, join, leave, heartbeat, validateJoinIdentity,
};
