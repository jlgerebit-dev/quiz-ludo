const { Router } = require('express');
const controller = require('../controllers/users.controller');
const requireUser = require('../middlewares/require-user');
const validate = require('../middlewares/validate');
const { changeRoleRules } = require('../validators/users.validators');

const router = Router();

router.use(requireUser('ADMIN'));
router.get('/', controller.list);
router.patch('/:id/role', changeRoleRules, validate, controller.changeRole);

module.exports = router;
