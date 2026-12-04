const { body } = require('express-validator');
const passwordService = require('../security/password');

const schoolId = body('school_id')
  .isString().withMessage('School ID must be text.')
  .bail()
  .trim()
  .matches(/^[A-Za-z0-9][A-Za-z0-9-]{2,31}$/)
  .withMessage('School ID must be 3 to 32 letters, numbers, or hyphens.');

const registerRules = [
  schoolId,
  body('full_name')
    .isString().withMessage('Full name must be text.')
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 }).withMessage('Full name must be 2 to 120 characters.'),
  body('email')
    .isString().withMessage('Email must be text.')
    .bail()
    .trim()
    .isEmail().withMessage('Enter a valid email address.')
    .normalizeEmail()
    .isLength({ max: 160 }).withMessage('Email cannot exceed 160 characters.'),
  body('password')
    .isString().withMessage('Password must be text.')
    .bail()
    .custom((value) => Buffer.byteLength(value, 'utf8') <= 72)
    .withMessage('Password cannot exceed 72 bytes.')
    .isLength({ min: 8, max: 72 }).withMessage('Password must be 8 to 72 characters.')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter.')
    .matches(/[0-9]/).withMessage('Password must contain a number.'),
];

const loginRules = [
  schoolId,
  body('password')
    .isString().withMessage('Password must be text.')
    .bail()
    .custom((value) => Buffer.byteLength(value, 'utf8') <= 72)
    .withMessage('Password cannot exceed 72 bytes.'),
];

module.exports = { registerRules, loginRules };
