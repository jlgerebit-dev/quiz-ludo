const { Router } = require('express');
const { body, param, query } = require('express-validator');
const controller = require('../controllers/sessions.controller');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');

const router = Router();

function validateCode() {
  return param('code').matches(/^[0-9]{6}$/).withMessage('code must contain exactly six digits.');
}

function validateObjectBody(allowedKeys) {
  return body().custom((value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('Request body must be a JSON object.');
    }
    if (Object.keys(value).some((key) => !allowedKeys.includes(key))) {
      throw new Error(`Only these fields are allowed: ${allowedKeys.join(', ')}.`);
    }
    return true;
  });
}

function validatePositiveId(field) {
  return body(field)
    .exists()
    .withMessage(`${field} is required.`)
    .bail()
    .isInt({ min: 1, max: 2147483647 })
    .withMessage(`${field} must be a positive integer.`);
}

router.post(
  '/',
  validateObjectBody(['host_id', 'question_set_id']),
  validatePositiveId('host_id'),
  validatePositiveId('question_set_id'),
  validate,
  controller.create
);
router.get('/:code', validateCode(), validate, controller.get);
router.patch(
  '/:code',
  validateCode(),
  validateObjectBody(['action', 'current_position']),
  body().custom((value) => {
    if (Object.hasOwn(value, 'action') === Object.hasOwn(value, 'current_position')) {
      throw new Error('Provide exactly one of action or current_position.');
    }
    return true;
  }),
  body('action').optional().isIn(['start', 'close']).withMessage('action must be "start" or "close".'),
  body('current_position')
    .optional()
    .isInt({ min: 1, max: 2147483647 })
    .withMessage('current_position must be a positive integer.')
    .toInt(),
  validate,
  controller.changeStatus
);
router.post(
  '/:code/players',
  validateCode(),
  validateObjectBody(['nickname']),
  body('nickname')
    .exists()
    .withMessage('nickname is required.')
    .bail()
    .isString()
    .withMessage('nickname must be a string.')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('nickname must not be empty.')
    .bail()
    .isLength({ min: 2, max: 20 })
    .withMessage('nickname must be 2 to 20 characters long.'),
  validate,
  requireUser(),
  controller.join
);
router.get('/:code/players', validateCode(), validate, controller.listPlayers);
router.delete('/:code/players/me', validateCode(), validate, requireUser(), controller.leave);
router.post('/:code/players/heartbeat', validateCode(), validate, requireUser(), controller.heartbeat);
router.get('/:code/question', validateCode(), validate, controller.getQuestion);
router.post(
  '/:code/answers',
  validateCode(),
  validateObjectBody(['question_id', 'choice_id']),
  body('question_id')
    .exists()
    .withMessage('question_id is required.')
    .bail()
    .isInt({ min: 1, max: 2147483647 })
    .withMessage('question_id must be a positive integer.')
    .toInt(),
  body('choice_id')
    .exists()
    .withMessage('choice_id is required.')
    .bail()
    .isInt({ min: 0, max: 3 })
    .withMessage('choice_id must be an integer from 0 to 3.')
    .toInt(),
  validate,
  requireUser(),
  controller.answer
);
router.post(
  '/:code/roll',
  validateCode(),
  validateObjectBody(['token']),
  body('token')
    .optional()
    .isIn(['auto', 'token_1', 'token_2', '1', '2'])
    .withMessage('token must be "auto", "token_1", or "token_2".'),
  validate,
  requireUser(),
  controller.roll
);
router.get(
  '/:code/leaderboard',
  validateCode(),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit must be from 1 to 50.'),
  validate,
  controller.leaderboard
);

module.exports = router;
