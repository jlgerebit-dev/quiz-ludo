const { matchedData } = require('express-validator');
const authService = require('../services/auth.service');

async function register(req, res) {
  const user = await authService.register(matchedData(req, { locations: ['body'] }));
  return res.status(201).json({ user });
}

async function login(req, res) {
  const result = await authService.login(matchedData(req, { locations: ['body'] }));
  return res.status(200).json(result);
}

function me(req, res) {
  return res.status(200).json({ user: authService.publicUser(req.account) });
}

module.exports = { register, login, me };
