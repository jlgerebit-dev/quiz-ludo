const { body } = require('express-validator');

const editableFields = ['question_text', 'choices', 'time_limit_sec'];

function validateObjectBody({ requireAtLeastOne = false } = {}) {
  return body().custom((value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Request body must be a JSON object.');
    }

    const keys = Object.keys(value);
    if (keys.some((key) => !editableFields.includes(key))) {
      throw new Error(`Only these fields may be changed: ${editableFields.join(', ')}.`);
    }
    if (requireAtLeastOne && keys.length === 0) {
      throw new Error('Provide at least one field to update.');
    }
    return true;
  });
}

const questionText = body('question_text')
  .optional()
  .isString().withMessage('question_text must be a string.')
  .bail()
  .trim()
  .isLength({ min: 1, max: 1000 })
  .withMessage('question_text must be 1 to 1000 characters.');

const choices = body('choices')
  .optional()
  .isArray({ min: 2, max: 4 })
  .withMessage('choices must contain 2 to 4 entries.')
  .bail()
  .custom((entries) => {
    if (!entries.every((entry) => (
      entry
      && typeof entry === 'object'
      && !Array.isArray(entry)
      && Object.keys(entry).every((key) => ['text', 'is_correct'].includes(key))
      && typeof entry.text === 'string'
      && entry.text.trim().length > 0
      && entry.text.trim().length <= 200
      && typeof entry.is_correct === 'boolean'
    ))) {
      throw new Error('Each choice needs non-empty text (up to 200 characters) and a boolean is_correct field.');
    }
    if (entries.filter((entry) => entry.is_correct).length !== 1) {
      throw new Error('Exactly one choice must have is_correct set to true.');
    }
    return true;
  })
  .customSanitizer((entries) => entries.map((entry) => ({
    text: entry.text.trim(),
    is_correct: entry.is_correct,
  })));

const timeLimit = body('time_limit_sec')
  .optional()
  .isInt({ min: 5, max: 60 })
  .withMessage('time_limit_sec must be an integer from 5 to 60.')
  .toInt();

const questionRules = [
  validateObjectBody(),
  body('question_text').exists().withMessage('question_text is required.'),
  body('choices').exists().withMessage('choices are required.'),
  questionText,
  choices,
  timeLimit,
];

const questionUpdateRules = [
  validateObjectBody({ requireAtLeastOne: true }),
  questionText,
  choices,
  timeLimit,
];

module.exports = { questionRules, questionUpdateRules };
