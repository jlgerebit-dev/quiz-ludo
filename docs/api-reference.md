# API reference: Quiz Ludo API 1.3.0

Generated from `src/docs/openapi.yaml` by `npm run docs:api`. Base URL: `/api/v1`. Try every endpoint in Swagger UI at `/api/v1/docs/`.

Every error answers `{ "error": { "code": "...", "message": "..." } }`. "Login" means the header `Authorization: Bearer <token>`.

## Hub Contract

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/health` | Check API and database health | nothing | 200, 500, 503 |
| GET | `/game-info` | Get the game card shown in Library Game Hub | nothing | 200 |
| GET | `/results` | List finished games and their podiums | X-Hub-Key | 200, 400, 401, 500 |

## Accounts

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/auth/register` | Register a player account | nothing | 201, 400, 409, 500 |
| POST | `/auth/login` | Log in with school ID and password | nothing | 200, 400, 401, 500 |
| GET | `/auth/me` | Get the authenticated account | login | 200, 401, 500 |

## Users

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/users` | List sanitized user accounts | login | 200, 401, 403, 500 |
| PATCH | `/users/{id}/role` | Change a user's role | login | 200, 400, 401, 403, 404, 409, 500 |

## Question Sets

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/question-sets` | Search and paginate question sets | nothing | 200, 400, 500 |
| POST | `/question-sets` | Create a question set | login, X-Hub-Key | 201, 400, 500 |
| GET | `/question-sets/{id}` | Get one question set | nothing | 200, 400, 404, 500 |
| PATCH | `/question-sets/{id}` | Update question-set metadata | nothing | 200, 400, 404, 409, 500 |
| DELETE | `/question-sets/{id}` | Delete a question set | nothing | 204, 400, 404, 409, 500 |
| GET | `/question-sets/{id}/questions` | List questions in an owned set | login | 200, 400, 401, 403, 404, 500 |
| POST | `/question-sets/{id}/questions` | Add a question to an owned set | login | 201, 400, 401, 403, 404, 409, 500 |
| PATCH | `/question-sets/{id}/questions/{questionId}` | Update a question and its answer choices | login | 200, 400, 401, 403, 404, 409, 500 |
| DELETE | `/question-sets/{id}/questions/{questionId}` | Delete a question from an owned set | login | 204, 400, 401, 403, 404, 409, 500 |
| PUT | `/question-sets/{id}/cover` | Upload a question-set cover image | login | 200, 400, 401, 403, 404, 409, 413, 500 |

## Sessions

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| POST | `/sessions` | Create a waiting game | nothing | 201, 400, 404, 409, 500 |
| GET | `/sessions/{code}` | Get game status and turn state | nothing | 200, 400, 404, 500 |
| PATCH | `/sessions/{code}` | Start, close, or advance a game | nothing | 200, 400, 404, 409, 500 |
| GET | `/sessions/{code}/players` | List player and bot seats | nothing | 200, 400, 404, 500 |
| POST | `/sessions/{code}/players` | Join a game or rejoin your existing seat | login | 200, 201, 400, 401, 404, 409, 500 |
| DELETE | `/sessions/{code}/players/me` | Leave a running game | login | 200, 400, 401, 403, 404, 409, 500 |
| POST | `/sessions/{code}/players/heartbeat` | Mark the authenticated player's activity | login | 200, 400, 401, 403, 404, 409, 500 |

## Gameplay

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/sessions/{code}/question` | Get the current question without its answer key | nothing | 200, 400, 404, 409, 500 |
| POST | `/sessions/{code}/answers` | Submit an answer for the current question | login | 201, 400, 401, 403, 404, 409, 500 |
| POST | `/sessions/{code}/roll` | Roll and move a token after winning the question | login | 200, 400, 401, 403, 404, 409, 500 |
| GET | `/sessions/{code}/leaderboard` | Get player rankings and board progress | nothing | 200, 400, 404, 500 |

## API Docs

| Method | Path | What it does | Needs | Answers |
|---|---|---|---|---|
| GET | `/openapi.json` | Download the OpenAPI specification | nothing | 200, 500 |
| GET | `/docs/` | Open interactive Swagger UI | nothing | 200, 500 |

