const { body, param } = require('express-validator');

const id = param('id')
  .isInt({ min: 1 }).withMessage('User ID must be a positive integer.')
  .toInt();

const changeRoleRules = [
  id,
  body('role')
    .isIn(['PLAYER', 'HOST', 'ADMIN'])
    .withMessage('Role must be PLAYER, HOST, or ADMIN.'),
];

module.exports = { changeRoleRules };
