# User guide: Quiz Ludo API

Quiz Ludo is a classroom and library quiz-and-dice race for 1 to 4 players. A host
opens a room; players answer first to roll and race both tokens home. The SE1
deliverable is the backend API; a player/host web interface is left for SE2.

For local development, use `http://localhost:3001/api/v1`. Open Swagger UI at
`/api/v1/docs/`, or import the Postman collection under `docs/postman/`. Live API:
`https://quiz-ludo-jlgerebit.onrender.com/api/v1`.

## Players

1. Register with `POST /auth/register`, or use a development/test demo account.
2. Log in with `POST /auth/login` and send the returned token as
   `Authorization: Bearer <token>`.
3. Join a waiting room with `POST /sessions/{code}/players` and a 2-to-20-character
   nickname. The room assigns a color. Rejoining with the same account returns the
   same seat unless a bot has taken it over.
4. Read `GET /sessions/{code}/question`. Submit only its `question_id` and a
   zero-based `choice_id` to `POST /sessions/{code}/answers`. You may answer once
   per round. Wrong and late answers score zero; the first correct answer earns
   100 points and gets to roll. Send
   `POST /sessions/{code}/players/heartbeat` while active to keep your seat.
5. The round winner rolls with `POST /sessions/{code}/roll`, choosing `auto`,
   `token_1`, or `token_2`. `GET /sessions/{code}/leaderboard` shows progress,
   score, and tokens home. Two tokens home wins the match.

A human player completes a game by answering at least one question and remaining a
human player through the end of the match. A seat taken over by a bot is not included
as a human result.

## Hosts

1. Log in as a `HOST`; prepare a question set with 2-to-4 answer choices per question
   using the question-set API. Set a time limit from 5 to 60 seconds (default 15).
2. Create a room with `POST /sessions`, using `host_id` and `question_set_id`. Share
   the returned six-digit code with players.
3. Players join before the host starts with
   `PATCH /sessions/{code}` and `{"action":"start"}`. Empty seats become bots.
   Read the session and leaderboard endpoints to observe the game. A winner rolls
   automatically after 12 seconds if they do not roll themselves.
4. End a match with `PATCH /sessions/{code}` and `{"action":"close"}`. The results
   endpoint reports a no-winner close with the same completion rule.

Session create/start/close actions currently accept no authenticated host ownership
check; create uses `host_id` from the request. This is an interim classroom contract.

## Admins

Log in with an administrator account to list users using `GET /users` and change
roles using `PATCH /users/{id}/role`. New accounts are always players. The first
administrator on a new server must be provisioned by the deployment owner.

## The Library Game Hub

The Hub calls `GET /results` with `X-Hub-Key`; use `?since=<ISO timestamp>` to
request games that ended after a point in time. Each game includes human players,
completion status, scores, ranks, and a podium. Bots and seats they have taken over
are excluded.

## When something goes wrong

Errors use `{ "error": { "code": "...", "message": "..." } }`. Common responses:

- `400 VALIDATION_FAILED` or `INVALID_CHOICE`: malformed request or choice outside
  the current question.
- `401 AUTH_REQUIRED`: log in and send a bearer token.
- `403 FORBIDDEN`: the account does not control a seat or is not allowed to perform
  the action.
- `404 SESSION_NOT_FOUND`: check the six-digit room code.
- `409 ANSWER_ALREADY_SUBMITTED`: each player gets one attempt per question round.
- `409 NOT_NEXT_QUESTION` or `QUESTION_STILL_ACTIVE`: do not skip a question.
- `409 ROLL_PENDING`: the round winner must roll before the next question.

Import [`../postman/quiz-ludo-auth.postman_collection.json`](../postman/quiz-ludo-auth.postman_collection.json)
(or [`postman/quiz-ludo.postman_collection.json`](postman/quiz-ludo.postman_collection.json))
and run login requests first to try the question-bank and whole-game flows.
