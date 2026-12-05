const sessionsService = require('../services/sessions.service');
const gameplayService = require('../services/gameplay.service');

function sessionJson(session) {
  return {
    session_id: session.session_id,
    code: session.code,
    host_id: session.host_id,
    question_set_id: session.question_set_id,
    status: session.status,
    current_question_index: session.current_question_index,
    current_position: session.current_question_index + 1,
    question_started_at: session.question_started_at,
    round_winner_id: session.round_winner_id,
    roll_pending: session.roll_pending,
    started_at: session.started_at,
    ended_at: session.ended_at,
    created_at: session.created_at,
    last_event: session.last_event,
    last_die: session.last_die,
    winner_nickname: session.winner_nickname,
  };
}

function playerJson(player) {
  return {
    session_player_id: player.session_player_id,
    user_id: player.user_id,
    nickname: player.nickname,
    color: player.color,
    score: player.score,
    token_1_pos: player.token_1_pos,
    token_2_pos: player.token_2_pos,
    is_bot: player.is_bot,
    joined_at: player.joined_at,
  };
}

async function create(req, res) {
  const session = await sessionsService.create(req.body);
  res.status(201).json({ session: sessionJson(session) });
}

async function get(req, res) {
  const session = await sessionsService.get(req.params.code);
  res.status(200).json({ session: sessionJson(session) });
}

async function changeStatus(req, res) {
  const session = await sessionsService.changeStatus(
    req.params.code,
    req.body.action,
    req.body.current_position
  );
  res.status(200).json({ session: sessionJson(session) });
}

async function join(req, res) {
  sessionsService.validateJoinIdentity(req.user);
  const { player, rejoined } = await sessionsService.join(
    req.params.code,
    req.user.user_id,
    req.body.nickname
  );
  res.status(rejoined ? 200 : 201).json({ player: playerJson(player), rejoined });
}

async function listPlayers(req, res) {
  const players = await sessionsService.listPlayers(req.params.code);
  res.status(200).json({ players: players.map(playerJson) });
}

async function leave(req, res) {
  const { player, session } = await sessionsService.leave(req.params.code, req.user.user_id);
  res.status(200).json({ player: playerJson(player), session: sessionJson(session) });
}

async function heartbeat(req, res) {
  const player = await sessionsService.heartbeat(req.params.code, req.user.user_id);
  res.status(200).json({ player: playerJson(player) });
}

async function getQuestion(req, res) {
  const question = await gameplayService.getCurrentQuestion(req.params.code);
  res.status(200).json({ question });
}

async function answer(req, res) {
  const result = await gameplayService.answerCurrentQuestion(
    req.params.code,
    req.user.user_id,
    req.body.question_id,
    req.body.choice_id
  );
  res.status(201).json({ answer: result });
}

async function roll(req, res) {
  const result = await gameplayService.roll(req.params.code, req.user.user_id, req.body.token || 'auto');
  res.status(200).json({
    roll: {
      die: result.die,
      token: result.token,
      position: result.position,
      captured: result.captured,
      winner: result.winner,
      player: playerJson(result.player),
      session: sessionJson(result.session),
    },
  });
}

async function leaderboard(req, res) {
  const result = await gameplayService.getLeaderboard(req.params.code, Number(req.query.limit) || 10);
  res.status(200).json({ leaderboard: result });
}

module.exports = {
  create, get, changeStatus, join, listPlayers, leave, heartbeat, getQuestion, answer, roll, leaderboard,
};
