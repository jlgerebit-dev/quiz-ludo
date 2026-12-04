const { matchedData } = require('express-validator');
const path = require('node:path');
const questionSetsService = require('../services/question-sets.service');
const paginate = require('../utils/paginate');
const { removeCoverFile } = require('../utils/upload-files');

async function list(req, res) {
  const filters = matchedData(req, { locations: ['query'] });
  const options = {
    page: filters.page || 1,
    limit: filters.limit || 10,
    sort: filters.sort || 'question_set_id',
    order: filters.order || 'asc',
    q: filters.q || '',
  };
  const { rows, count } = await questionSetsService.list(options);
  res.status(200).json(paginate.envelope(rows, count, options));
}

async function get(req, res) {
  const questionSet = await questionSetsService.get(Number(req.params.id));
  res.status(200).json({ question_set: questionSet });
}

async function create(req, res) {
  const { title, description, category } = req.body;
  const questionSet = await questionSetsService.create(
    { title, description, category },
    req.user
  );
  res.status(201).json({ question_set: questionSet });
}

async function update(req, res) {
  const { title, description, category } = req.body;
  const questionSet = await questionSetsService.update(Number(req.params.id), {
    title,
    description,
    category,
  });
  res.status(200).json({ question_set: questionSet });
}

async function remove(req, res) {
  await questionSetsService.remove(Number(req.params.id));
  res.status(204).end();
}

async function listQuestions(req, res) {
  const questionSet = await questionSetsService.listQuestions(
    Number(req.params.id),
    req.user.user_id
  );
  res.status(200).json({ question_set: questionSet });
}

async function createQuestion(req, res) {
  const question = await questionSetsService.createQuestion(
    Number(req.params.id),
    req.user.user_id,
    matchedData(req, { locations: ['body'] })
  );
  res.status(201).json({ question });
}

async function updateQuestion(req, res) {
  const question = await questionSetsService.updateQuestion(
    Number(req.params.id),
    Number(req.params.questionId),
    req.user.user_id,
    matchedData(req, { locations: ['body'] })
  );
  res.status(200).json({ question });
}

async function deleteQuestion(req, res) {
  await questionSetsService.deleteQuestion(
    Number(req.params.id),
    Number(req.params.questionId),
    req.user.user_id
  );
  res.status(204).end();
}

async function updateCover(req, res) {
  let result;
  try {
    result = await questionSetsService.updateCover(
      Number(req.params.id),
      req.user.user_id,
      `/uploads/covers/${req.file.filename}`
    );
  } catch (error) {
    try {
      await removeCoverFile(req.file.filename);
    } catch (cleanupError) {
      console.error(`Failed to remove rejected cover ${req.file.filename}.`, cleanupError);
    }
    throw error;
  }

  if (result.previousCover?.startsWith('/uploads/covers/')) {
    try {
      await removeCoverFile(path.basename(result.previousCover));
    } catch (cleanupError) {
      console.error(`Failed to remove replaced cover ${result.previousCover}.`, cleanupError);
    }
  }
  res.status(200).json({ question_set: result.questionSet });
}

module.exports = {
  list,
  get,
  create,
  update,
  remove,
  listQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  updateCover,
};
