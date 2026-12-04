const { Host, QuestionSet, Session, SessionPlayer, sequelize } = require('../models');

function transaction(callback) {
  return sequelize.transaction(callback);
}

function findHostById(id, options) {
  return Host.findByPk(id, options);
}

function findQuestionSetById(id, options) {
  return QuestionSet.findByPk(id, options);
}

function create(attributes, options) {
  return Session.create(attributes, options);
}

function findByCode(code, options) {
  return Session.findOne({ where: { code }, ...options });
}

function listPlayers(sessionId, options) {
  return SessionPlayer.findAll({
    where: { session_id: sessionId },
    order: [['joined_at', 'ASC'], ['session_player_id', 'ASC']],
    ...options,
  });
}

function findPlayer(sessionId, userId, options) {
  return SessionPlayer.findOne({
    where: { session_id: sessionId, user_id: userId },
    ...options,
  });
}

function createPlayer(attributes, options) {
  return SessionPlayer.create(attributes, options);
}

module.exports = {
  transaction,
  findHostById,
  findQuestionSetById,
  create,
  findByCode,
  listPlayers,
  findPlayer,
  createPlayer,
};
