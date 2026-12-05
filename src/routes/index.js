// The single place that maps URLs to route files.
const { Router } = require('express');
const currentUser = require('../middlewares/current-user');

const router = Router();

// Hub Contract endpoints: open to everyone, so they come before currentUser.
router.use('/', require('./docs.routes'));
router.use('/health', require('./health.routes'));
router.use('/game-info', require('./game-info.routes'));
router.use('/results', require('./results.routes'));

// From here on, req.user says who is calling (or null).
router.use(currentUser);

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./users.routes'));
router.use('/question-sets', require('./question-sets.routes'));
router.use('/sessions', require('./sessions.routes'));

module.exports = router;
