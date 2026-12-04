const crypto = require('node:crypto');
const { UniqueConstraintError } = require('sequelize');
const { badRequest, conflict, notFound } = require('../errors/app-error');
const sessionsRepository = require('../repositories/sessions.repository');

const PLAYER_COLORS = ['Red', 'Green', 'Yellow', 'Blue'];
const MAX_PLAYERS = 4;
const CODE_ATTEMPTS = 5;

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

async function changeStatus(code, action) {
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

      return session.update({ status: 'playing', started_at: new Date() }, { transaction });
    }

    if (session.status === 'ended') return session;
    return session.update({ status: 'ended', ended_at: new Date() }, { transaction });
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

function validateJoinIdentity(user) {
  if (!user || !Number.isInteger(user.user_id)) {
    throw badRequest('INVALID_PLAYER', 'A valid demo user is required to join this game.');
  }
}

module.exports = { create, get, listPlayers, changeStatus, join, validateJoinIdentity };
