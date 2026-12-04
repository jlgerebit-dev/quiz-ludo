const { Router } = require('express');
const { body, param } = require('express-validator');
const controller = require('../controllers/question-sets.controller');
const validate = require('../middlewares/validate');

const router = Router();
const editableFields = ['title', 'description', 'category'];

function validateId() {
  return param('id')
    .isInt({ min: 1, max: 2147483647 })
    .withMessage('id must be a positive integer.');
}

function validateFields({ requireAtLeastOne = false } = {}) {
  return [
    body().custom((value) => {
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
    }),
    body('title')
      .optional()
      .isString()
      .withMessage('title must be a string.')
      .bail()
      .trim()
      .notEmpty()
      .withMessage('title must not be empty.')
      .bail()
      .isLength({ max: 160 })
      .withMessage('title must be 160 characters or fewer.'),
    body('description')
      .optional({ nullable: true })
      .isString()
      .withMessage('description must be a string or null.')
      .bail()
      .trim(),
    body('category')
      .optional()
      .isString()
      .withMessage('category must be a string.')
      .bail()
      .trim()
      .notEmpty()
      .withMessage('category must not be empty.')
      .bail()
      .isLength({ max: 60 })
      .withMessage('category must be 60 characters or fewer.'),
  ];
}

router.get('/', controller.list);
router.post(
  '/',
  ...validateFields(),
  body('title')
    .exists()
    .withMessage('title is required.')
    .bail()
    .isString()
    .withMessage('title must be a string.'),
  validate,
  controller.create
);
router.get('/:id', validateId(), validate, controller.get);
router.patch('/:id', validateId(), ...validateFields({ requireAtLeastOne: true }), validate, controller.update);
router.delete('/:id', validateId(), validate, controller.remove);

module.exports = router;
