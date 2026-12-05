# Quiz Ludo API

Live API: https://quiz-ludo-jlgerebit.onrender.com/api/v1
[![check](https://github.com/jlgerebit-dev/quiz-ludo/actions/workflows/check.yml/badge.svg)](https://github.com/jlgerebit-dev/quiz-ludo/actions/workflows/check.yml)

Backend API for Quiz Ludo, a classroom and library quiz-and-dice race for the SorSU Bulan Campus library.
CS 313 Software Engineering 1, A.Y. 2026-2027. Version 1.3.0.

- Developer: John Llyod Gerebit (jlgerebit-dev), BSCS 3-1
- Group and game concept: Group 10, Quiz Ludo

This is my own build of my group's game concept. Every commit in this repository was made by me, with Git, on my own computer or in my own Codespace.

## Documentation

- [Technical specification](docs/technical-spec.md)
- [Data dictionary](docs/data-dictionary.md)
- [API reference](docs/api-reference.md)
- [User guide](docs/user-guide.md)
- [SE2 handoff](docs/se2-handoff.md)
- [Development journey](docs/development-journey.md)
- [Changelog](CHANGELOG.md)
- The six diagrams (use case, class, sequence, activity, ERD, architecture) are in `docs/diagrams/`.

## Tech stack

| Layer | Tool |
|---|---|
| Runtime | Node.js 22 LTS or newer |
| Web framework | Express 5 |
| Database | PostgreSQL 16 or newer |
| ORM and migrations | Sequelize 6 with sequelize-cli |
| Security | bcryptjs, jsonwebtoken, helmet, cors |
| Tests | Jest and supertest |
| Documentation | OpenAPI 3 with Swagger UI |

## Setup

```
git clone https://github.com/jlgerebit-dev/quiz-ludo.git
cd quiz-ludo
npm install
```

Copy `.env.example` to `.env`, then put your own PostgreSQL password in `DB_PASSWORD` and your own random value in `JWT_SECRET`.

```
npm run db:create     (first time only)
npm run db:migrate
npm run db:seed
npm run db:check
npm run dev
```

## Environment variables

| Key | Example | Purpose |
|---|---|---|
| NODE_ENV | development | Which config block to use |
| PORT | 3001 | Port the API listens on (the library assigns the final port at deployment) |
| DB_HOST | 127.0.0.1 | PostgreSQL host |
| DB_PORT | 5432 | PostgreSQL port |
| DB_NAME | quiz_ludo | Database name: your game slug, with underscores |
| DB_USER | postgres | Database user |
| DB_PASSWORD | (your own) | Database password. Never commit this. |
| HUB_API_KEY | dev-hub-key | Key the Library Game Hub sends to read results. The library gives the real one at deployment. |
| JWT_SECRET | (64 random hex characters) | Signs login tokens. Never commit it. |
| JWT_EXPIRES_IN | 1h | How long a login token lasts |
| CORS_ORIGINS | http://localhost:5173 | Browser origins allowed to read answers, separated by commas |
| DATABASE_URL | (set by Render) | Server database connection. When set, the five DB_ keys are not needed. |
| DB_SSL | true | Use an encrypted database connection when the server requires it |
| ADMIN_SCHOOL_ID | SU-2099-0005 | School ID of the first admin on a server (used once by `create-admin`) |
| ADMIN_PASSWORD | (12 or more characters) | Password of the first admin on a server. Never commit it. |

## Endpoints (Hub Contract v1.3)

Base URL: `http://localhost:3001/api/v1`

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | /health | Is the API up and can it reach the database? | 200 (503 when the database is down) |
| GET | /game-info | Slug, name, group, developer, description, player limits, version | 200 |
| GET | /results | Finished games, every human player, and the top 3. Needs the `X-Hub-Key` header. Optional `?since=` | 200 (401 without the key) |

To test `/results` locally (for example in Postman), add the request header `X-Hub-Key: dev-hub-key`. A plain browser visit cannot send it, so it always gets 401.

## API documentation

When the API is running locally, Swagger UI is available at `http://localhost:3001/api/v1/docs/` and the raw OpenAPI document is available at `http://localhost:3001/api/v1/openapi.json`.

Live Swagger UI: https://quiz-ludo-jlgerebit.onrender.com/api/v1/docs/

In Swagger UI, call `POST /auth/login`, copy the returned bearer token, click **Authorize**, and enter the token for protected endpoints. For Hub Contract results, use the `X-Hub-Key` header; locally the key is `dev-hub-key`.

The printed version of this reference is in [docs/api-reference.md](docs/api-reference.md).

## Authentication

Register and log in through `/auth/register` and `/auth/login`. Send the returned token as `Authorization: Bearer <token>` on protected requests. A new account is always a PLAYER; an ADMIN can promote it to HOST or ADMIN. Nested question-bank routes require a HOST owner. Joining a session, answering, rolling, and heartbeats require a bearer token. Session create/start/close still accept no host ownership check (interim classroom contract).

| Method | Path | Purpose | Success |
|---|---|---|---|
| POST | /auth/register | Register with `school_id`, `full_name`, `email`, and `password` | 201 |
| POST | /auth/login | Exchange a school ID and password for a bearer token | 200 |
| GET | /auth/me | Read the authenticated account | 200 |
| GET | /users | List accounts; administrator only | 200 |
| PATCH | /users/{id}/role | Set a user's role to `PLAYER`, `HOST`, or `ADMIN`; administrator only | 200 |

## Module 1 endpoints (question sets)

Question-set list, read, and root CRUD remain public. An authenticated HOST who creates a set owns it; an unauthenticated create makes a shared set.

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | /question-sets | List sets (`page`, `limit`, `q`, `sort`, `order`) | 200 `{ data, meta }` |
| POST | /question-sets | Create a set (`title`, optional `description`, `category`) | 201 |
| GET | /question-sets/{id} | Read one set as `{ "question_set": {...} }` | 200 |
| PATCH | /question-sets/{id} | Change `title`, `description`, and/or `category` | 200 |
| DELETE | /question-sets/{id} | Delete a set | 204 |

Rules worth knowing:

- Pagination defaults to page 1 with 10 items (maximum 50). Sort is limited to `question_set_id`, `title`, `category`, and `created_at`.
- Search (`q`) matches title, category, or description.
- Once any session references a set, its details, questions, and cover are frozen (`409`).

## Question bank endpoints (Milestone M2)

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET / POST | /question-sets/{id}/questions | List or add questions and choices (HOST owner) | 200 / 201 |
| PATCH / DELETE | /question-sets/{id}/questions/{questionId} | Edit or remove a question (HOST owner) | 200 / 204 |
| PUT | /question-sets/{id}/cover | Upload or replace a PNG/JPEG cover (HOST owner, ≤ 1 MB) | 200 |

Questions have 2 to 4 choices and exactly one correct answer. `time_limit_sec` is 5 to 60 (default 15). Covers are renamed by the server and served from `/uploads/covers/`.

## Module 2 endpoints (sessions and players)

| Method | Path | Purpose | Success |
|---|---|---|---|
| POST | /sessions | Create a waiting room (`host_id`, `question_set_id`); server makes a six-digit `code` | 201 |
| GET | /sessions/{code} | Read game status and current game fields | 200 |
| PATCH | /sessions/{code} | Start with `{"action":"start"}`, close with `{"action":"close"}`, or advance with `{"current_position":...}` | 200 |
| POST | /sessions/{code}/players | Join with `{"nickname":"..."}` and a bearer token; same account rejoins its seat | 201 / 200 |
| GET | /sessions/{code}/players | List seats and scores | 200 |
| POST | /sessions/{code}/players/heartbeat | Mark an authenticated human player's activity | 200 |
| DELETE | /sessions/{code}/players/me | Leave a running match; a bot takes over the seat | 200 |

Request bodies:

- **POST /sessions:** `{ "host_id": 1, "question_set_id": 1 }` — server picks the join `code` and starts as `waiting`.
- **PATCH /sessions/{code}:** `{ "action": "start" }` or `{ "action": "close" }`.
- **POST /sessions/{code}/players:** `{ "nickname": "Ana" }` — nickname 2 to 20 characters, unique in the room.

Rules worth knowing:

- Capacity is 1 to 4 seats (Red, Green, Yellow, Blue). Starting fills empty seats with bots.
- Create/start/close do not yet verify host JWT ownership; create trusts `host_id` from the body.
- Closing sets status to `ended` so the match can appear in `/results`.

## Milestone M3 gameplay

| Method | Path | Who may call it | Purpose |
|---|---|---|---|
| GET | /sessions/{code}/question | Public | Read the current question and choice IDs without the answer key |
| POST | /sessions/{code}/answers | Seated bearer | Submit `question_id` and zero-based `choice_id` |
| POST | /sessions/{code}/roll | Round winner | Roll and move `auto`, `token_1`, or `token_2` |
| GET | /sessions/{code}/leaderboard?limit=10 | Public | Race ranking, progress, score, and tokens home |

The server owns timers, correctness, scores, and the die. Wrong and late answers score zero; the first correct answer in time earns 100 points and may roll. A winner who does not roll within 12 seconds (or a bot winner) is moved automatically. Tokens progress from base (0) through a 27-square ring to home (28). Captures on non-safe squares send an opponent to base (+50); reaching home awards 200. Both tokens home wins immediately. After the last question, the set cycles; `question_round` keeps answers unique.

Bots answer after 2.5–11.5 seconds with a 60% chance of being correct. A human inactive for 20 seconds, or who leaves, is taken over by a bot. In Postman, send a heartbeat or answer soon after start, or the scheduler will end the match when every human seat times out.

Import [`postman/quiz-ludo-auth.postman_collection.json`](./postman/quiz-ludo-auth.postman_collection.json). Run **Log in**, then **Question bank** and **Play a whole game**. The collection has 81 requests and 96 assertions on a fresh database. Collection variable `hubKey` defaults to `dev-hub-key` for local `/results`; use your live Hub key when pointing `baseUrl` at Render.

## What "completed" means in my game

A player has completed the game when they are still a human seat at match end and have submitted at least one answer. A seat taken over by a bot is not counted as a human result. Rank on the Hub podium follows score order among completed humans. The match winner is the first player to bring both tokens home; a host close or a match with no humans left ends without a winner.

## Tables

1. `users`
2. `hosts`
3. `question_sets`
4. `questions`
5. `sessions`
6. `session_players`
7. `answers`

## Demo accounts

Every seeded demo account uses the password `Aklat-Demo-2026`. These accounts exist only in the local and test databases. The live server is not seeded.

| School ID | Role | Useful for |
|---|---|---|
| `SU-2024-0001` | PLAYER | Join rooms, answer, roll |
| `SU-2024-0002` | HOST | Question bank (linked to the demo host profile) |
| `SU-2024-0003` | PLAYER | Second seated player in Postman gameplay |
| `SU-2024-0004` | PLAYER | Extra seeded player |
| `SU-2099-0005` | ADMIN | List users and change roles |

On Render, the first ADMIN comes from `ADMIN_SCHOOL_ID` / `ADMIN_PASSWORD` via `create-admin`. Other live accounts are registered through `POST /auth/register` (always PLAYER until an admin promotes them).

## Demo data

`npm run db:reset` runs the migrations and all seeders:

- Users Ana, Ben, Carla, and Dan; Ben is promoted to HOST and linked to the demo host.
- Question sets "Sample Mixed Bag" (shared) and "Philippine History" (owned by the demo host).
- Finished session `482913` with winner nickname Ana Dela Cruz, so `/results` has a sample match.

## How to run the tests

The test database is `<DB_NAME>_test`. Jest global setup rebuilds it from migrations before every run, so your own development data is never used.

```bash
npm test
npm run test:coverage
```

Unit tests live in `tests/unit`, HTTP tests live in `tests/api`, and shared setup lives in `tests/setup`.

Current results: 79 Jest tests passing with about 88% line coverage (`coverage/index.html`). The Postman collection has 81 requests and 96 assertions, all passing on a fresh database. Milestone notes for the portfolio (M6) and the test report (M7) are in [docs/development-journey.md](docs/development-journey.md).

## How to reproduce the test report

```bash
npm run db:reset
npm run dev
```

In another terminal:

```bash
npx newman run postman/quiz-ludo-auth.postman_collection.json
npm run test:coverage
```

Newman needs the API running. The coverage HTML report is written under `coverage/`. For a live smoke test, point Postman `baseUrl` at `https://quiz-ludo-jlgerebit.onrender.com/api/v1` and set `hubKey` to the Render Hub key. Expect a cold start of about a minute after the free service sleeps.

## Running on a server

Set `DATABASE_URL` for the server's PostgreSQL connection. `DB_SSL` enables encrypted PostgreSQL connections when required. Set `ADMIN_SCHOOL_ID` and `ADMIN_PASSWORD` once when starting a server; `npm run start:render` runs migrations, creates the first admin, and starts the API.

## Deploying to Render

In the Render dashboard, choose **New -> Blueprint**, select this repository, and let Render use `render.yaml`. Type these four values into Render by hand: `HUB_API_KEY`, `CORS_ORIGINS`, `ADMIN_SCHOOL_ID`, and `ADMIN_PASSWORD`.

The `start:render` command runs database migrations, creates the first admin, and starts the API. It does not run seeders, so the live database starts empty apart from the admin account.

The free plan's web service sleeps after 15 minutes without activity and takes about a minute to wake. Its database expires 30 days after creation, and there is no persistent disk, so uploaded covers disappear when the service restarts.

Check that the API is up at `/api/v1/health`; a healthy response shows `"database": "up"`.

To start using an empty live database, log in as the admin, register accounts, and promote the host account.

## Database scripts

| Command | What it does |
|---|---|
| npm run db:migrate | Runs migrations that have not run yet |
| npm run db:migrate:status | Lists every migration as up or down |
| npm run db:seed | Loads the seed data |
| npm run db:check | Counts the rows in every table |
| npm run db:reset | Empties the database, rebuilds every table and reloads the seed data |
| npm run docs:dictionary | Rewrites `docs/data-dictionary.md` from the real database and keeps your descriptions |
| npm run docs:api | Rewrites `docs/api-reference.md` from `src/docs/openapi.yaml` |
| npm run check | Runs the same automatic check that GitHub runs after every push |
