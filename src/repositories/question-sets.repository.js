const { QuestionSet } = require('../models');

function list() {
  return QuestionSet.findAll({ order: [['question_set_id', 'ASC']] });
}

function findById(id) {
  return QuestionSet.findByPk(id);
}

function create(attributes) {
  return QuestionSet.create(attributes);
}

function update(questionSet, attributes) {
  return questionSet.update(attributes);
}

function remove(questionSet) {
  return questionSet.destroy();
}

module.exports = { list, findById, create, update, remove };
