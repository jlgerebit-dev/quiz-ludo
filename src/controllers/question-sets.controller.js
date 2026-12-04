const questionSetsService = require('../services/question-sets.service');

async function list(req, res) {
  const questionSets = await questionSetsService.list();
  res.status(200).json({ question_sets: questionSets });
}

async function get(req, res) {
  const questionSet = await questionSetsService.get(Number(req.params.id));
  res.status(200).json({ question_set: questionSet });
}

async function create(req, res) {
  const { title, description, category } = req.body;
  const questionSet = await questionSetsService.create({ title, description, category });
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

module.exports = { list, get, create, update, remove };
