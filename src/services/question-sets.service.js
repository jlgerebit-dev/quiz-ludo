const { forbidden, notFound, conflict } = require('../errors/app-error');
const questionSetsRepository = require('../repositories/question-sets.repository');
const hostsRepository = require('../repositories/hosts.repository');

async function list(options) {
  return questionSetsRepository.list(options);
}

async function get(id) {
  const questionSet = await questionSetsRepository.findById(id);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set not found.');
  }
  return questionSet;
}

async function create(attributes, user) {
  let hostId = null;
  if (user?.role === 'HOST') {
    return questionSetsRepository.transaction(async (transaction) => {
      const host = await hostsRepository.findOrCreateForUser(user, transaction);
      return questionSetsRepository.create(
        { ...attributes, host_id: host.host_id },
        { transaction }
      );
    });
  }
  return questionSetsRepository.create({ ...attributes, host_id: hostId });
}

async function getOwned(id, userId, options) {
  const questionSet = await questionSetsRepository.findById(id, options);
  if (!questionSet) throw notFound('QUESTION_SET_NOT_FOUND', 'Question set not found.');

  const host = questionSet.host_id
    ? await hostsRepository.findById(questionSet.host_id, options)
    : null;
  if (!host || Number(host.user_id) !== Number(userId)) {
    throw forbidden('Only the host who owns this question set may manage its content.');
  }
  return questionSet;
}

async function assertEditable(questionSet, transaction) {
  if (await questionSetsRepository.countSessions(questionSet.question_set_id, { transaction }) > 0) {
    throw conflict('QUESTION_SET_IN_USE', 'A question set used by a game cannot be changed.');
  }
}

async function assertOwner(id, userId) {
  return getOwned(id, userId);
}

async function getWithQuestions(id, userId) {
  const questionSet = await questionSetsRepository.findOwnedWithQuestions(id, userId);
  if (!questionSet) {
    const exists = await questionSetsRepository.findById(id);
    if (!exists) throw notFound('QUESTION_SET_NOT_FOUND', 'Question set not found.');
    throw forbidden('Only the host who owns this question set may manage its content.');
  }

  const { question_set_id, title, description, category, cover_url, created_at } = questionSet;
  return {
    question_set_id,
    title,
    description,
    category,
    cover_url,
    created_at,
    questions: questionSet.questions.map(questionJson),
  };
}

function questionJson(question) {
  const choices = JSON.parse(question.choices_json);
  return {
    question_id: question.question_id,
    question_set_id: question.question_set_id,
    question_text: question.question_text,
    choices: choices.map((text, index) => ({
      text,
      is_correct: index === question.correct_index,
    })),
    time_limit_sec: question.time_limit_sec,
    created_at: question.created_at,
  };
}

function questionAttributes(input) {
  const attributes = {};
  if (input.question_text !== undefined) attributes.question_text = input.question_text;
  if (input.time_limit_sec !== undefined) attributes.time_limit_sec = input.time_limit_sec;
  if (input.choices !== undefined) {
    attributes.choices_json = JSON.stringify(input.choices.map((choice) => choice.text));
    attributes.correct_index = input.choices.findIndex((choice) => choice.is_correct);
  }
  return attributes;
}

function validateQuestionSet(questionSet) {
  if (!questionSet) throw notFound('QUESTION_SET_NOT_FOUND', 'Question set not found.');
}

async function listQuestions(id, userId) {
  const questionSet = await getWithQuestions(id, userId);
  return questionSet;
}

async function createQuestion(id, userId, input) {
  return questionSetsRepository.transaction(async (transaction) => {
    const questionSet = await getOwned(id, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    await assertEditable(questionSet, transaction);
    const question = await questionSetsRepository.createQuestion({
      question_set_id: questionSet.question_set_id,
      ...questionAttributes(input),
    }, { transaction });
    return questionJson(question);
  });
}

async function updateQuestion(id, questionId, userId, input) {
  return questionSetsRepository.transaction(async (transaction) => {
    const questionSet = await getOwned(id, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const question = await questionSetsRepository.findQuestion(id, questionId, { transaction });
    if (!question) throw notFound('QUESTION_NOT_FOUND', 'Question not found in this set.');
    await assertEditable(questionSet, transaction);
    await question.update(questionAttributes(input), { transaction });
    return questionJson(question);
  });
}

async function deleteQuestion(id, questionId, userId) {
  return questionSetsRepository.transaction(async (transaction) => {
    const questionSet = await getOwned(id, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const question = await questionSetsRepository.findQuestion(id, questionId, { transaction });
    if (!question) throw notFound('QUESTION_NOT_FOUND', 'Question not found in this set.');
    await assertEditable(questionSet, transaction);
    await question.destroy({ transaction });
  });
}

async function update(id, attributes) {
  return questionSetsRepository.transaction(async (transaction) => {
    const questionSet = await questionSetsRepository.findById(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    validateQuestionSet(questionSet);
    await assertEditable(questionSet, transaction);
    return questionSetsRepository.update(questionSet, attributes, { transaction });
  });
}

async function remove(id) {
  return questionSetsRepository.transaction(async (transaction) => {
    const questionSet = await questionSetsRepository.findById(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    validateQuestionSet(questionSet);
    await assertEditable(questionSet, transaction);
    await questionSetsRepository.remove(questionSet, { transaction });
  });
}

async function updateCover(id, userId, coverUrl) {
  return questionSetsRepository.transaction(async (transaction) => {
    const questionSet = await getOwned(id, userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    await assertEditable(questionSet, transaction);
    const previousCover = questionSet.cover_url;
    await questionSetsRepository.update(questionSet, { cover_url: coverUrl }, { transaction });
    return { questionSet, previousCover };
  });
}

module.exports = {
  list,
  get,
  create,
  assertOwner,
  getWithQuestions,
  listQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  updateCover,
  update,
  remove,
  questionJson,
};
