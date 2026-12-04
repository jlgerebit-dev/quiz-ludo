const { matchedData } = require('express-validator');
const usersService = require('../services/users.service');

async function list(req, res) {
  return res.status(200).json({ users: await usersService.list() });
}

async function changeRole(req, res) {
  const { id, role } = matchedData(req, { locations: ['body', 'params'] });
  const user = await usersService.changeRole(id, role, req.user.user_id);
  return res.status(200).json({ user });
}

module.exports = { list, changeRole };
