const { Answer, Question, QuestionSet, Session, SessionPlayer, sequelize } = require('../models');

function transaction(callback) {
  return sequelize.transaction(callback);
}

function findSession(code, options) {
  return Session.findOne({ where: { code }, ...options });
}

function findSessionById(sessionId, options) {
  return Session.findByPk(sessionId, options);
}

function listQuestions(questionSetId, options) {
  return Question.findAll({
    where: { question_set_id: questionSetId },
    order: [['question_id', 'ASC']],
    ...options,
  });
}

function findQuestionSet(questionSetId, options) {
  return QuestionSet.findByPk(questionSetId, options);
}

function findPlayer(sessionId, userId, options) {
  return SessionPlayer.findOne({
    where: { session_id: sessionId, user_id: userId },
    ...options,
  });
}

function findPlayerById(sessionId, sessionPlayerId, options) {
  return SessionPlayer.findOne({
    where: { session_id: sessionId, session_player_id: sessionPlayerId },
    ...options,
  });
}

function listPlayers(sessionId, options) {
  return SessionPlayer.findAll({
    where: { session_id: sessionId },
    order: [['joined_at', 'ASC'], ['session_player_id', 'ASC']],
    ...options,
  });
}

function countHumanPlayers(sessionId, options) {
  return SessionPlayer.count({
    where: { session_id: sessionId, is_bot: false },
    ...options,
  });
}

function findAnswer(sessionId, questionIndex, sessionPlayerId, options) {
  return Answer.findOne({
    where: {
      session_id: sessionId,
      q_index: questionIndex,
      session_player_id: sessionPlayerId,
    },
    ...options,
  });
}

function createAnswer(attributes, options) {
  return Answer.create(attributes, options);
}

function listAnswers(sessionId, options) {
  return Answer.findAll({ where: { session_id: sessionId }, ...options });
}

function listActiveSessions() {
  return Session.findAll({ where: { status: 'playing' } });
}

module.exports = {
  transaction,
  findSession,
  findSessionById,
  listQuestions,
  findQuestionSet,
  findPlayer,
  findPlayerById,
  listPlayers,
  countHumanPlayers,
  findAnswer,
  createAnswer,
  listAnswers,
  listActiveSessions,
};
