const { Router } = require('express');
const { body, param } = require('express-validator');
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
  validateObjectBody(['action']),
  body('action').isIn(['start', 'close']).withMessage('action must be "start" or "close".'),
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
    .isLength({ max: 40 })
    .withMessage('nickname must be 40 characters or fewer.'),
  validate,
  requireUser(),
  controller.join
);
router.get('/:code/players', validateCode(), validate, controller.listPlayers);

module.exports = router;
