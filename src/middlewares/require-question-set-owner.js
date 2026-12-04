const questionSetsService = require('../services/question-sets.service');

async function requireQuestionSetOwner(req, res, next) {
  await questionSetsService.assertOwner(Number(req.params.id), req.user.user_id);
  return next();
}

module.exports = requireQuestionSetOwner;
