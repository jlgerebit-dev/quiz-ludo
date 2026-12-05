const { Host, Question, QuestionSet, Session, SessionPlayer, sequelize } = require('../models');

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

function listQuestions(questionSetId, options) {
  return Question.findAll({
    where: { question_set_id: questionSetId },
    order: [['question_id', 'ASC']],
    ...options,
  });
}

function countHumanPlayers(sessionId, options) {
  return SessionPlayer.count({
    where: { session_id: sessionId, is_bot: false },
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
  listQuestions,
  countHumanPlayers,
  findPlayer,
  createPlayer,
};
