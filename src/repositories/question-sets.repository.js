const { Op } = require('sequelize');
const { QuestionSet, Host, Question, Session, sequelize } = require('../models');

function list({ page, limit, sort, order, q }) {
  const where = q
    ? {
        [Op.or]: [
          { title: { [Op.iLike]: `%${q}%` } },
          { description: { [Op.iLike]: `%${q}%` } },
          { category: { [Op.iLike]: `%${q}%` } },
        ],
      }
    : {};

  return QuestionSet.findAndCountAll({
    where,
    order: [[sort, order]],
    limit,
    offset: (page - 1) * limit,
  });
}

function findById(id, options) {
  return QuestionSet.findByPk(id, options);
}

function findOwnedWithQuestions(id, userId) {
  return QuestionSet.findOne({
    where: { question_set_id: id },
    include: [
      { model: Host, as: 'host', where: { user_id: userId }, required: true },
      { model: Question, as: 'questions', required: false },
    ],
    order: [[{ model: Question, as: 'questions' }, 'question_id', 'ASC']],
  });
}

function findQuestion(questionSetId, questionId, options) {
  return Question.findOne({
    where: { question_set_id: questionSetId, question_id: questionId },
    ...options,
  });
}

function createQuestion(attributes, options) {
  return Question.create(attributes, options);
}

function countSessions(questionSetId, options) {
  return Session.count({ where: { question_set_id: questionSetId }, ...options });
}

function transaction(callback) {
  return sequelize.transaction(callback);
}

function create(attributes, options) {
  return QuestionSet.create(attributes, options);
}

function update(questionSet, attributes, options) {
  return questionSet.update(attributes, options);
}

function remove(questionSet, options) {
  return questionSet.destroy(options);
}

module.exports = {
  list,
  findById,
  findOwnedWithQuestions,
  findQuestion,
  createQuestion,
  countSessions,
  transaction,
  create,
  update,
  remove,
};
