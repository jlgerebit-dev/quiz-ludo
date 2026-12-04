const { notFound } = require('../errors/app-error');
const questionSetsRepository = require('../repositories/question-sets.repository');

async function list() {
  return questionSetsRepository.list();
}

async function get(id) {
  const questionSet = await questionSetsRepository.findById(id);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set not found.');
  }
  return questionSet;
}

function create(attributes) {
  return questionSetsRepository.create(attributes);
}

async function update(id, attributes) {
  const questionSet = await get(id);
  return questionSetsRepository.update(questionSet, attributes);
}

async function remove(id) {
  const questionSet = await get(id);
  await questionSetsRepository.remove(questionSet);
}

module.exports = { list, get, create, update, remove };
