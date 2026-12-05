# Technical specification: Quiz Ludo API

Version 1.3.0, SE1 final build. Developer: John Llyod Gerebit (jlgerebit-dev), BSCS 3-1. Group: Group 10.

## 1. Purpose and scope

Quiz Ludo is a classroom and library game for 1 to 4 players on their own phones or laptops. A teacher or librarian (the host) runs the game and projects the host screen so everyone can watch. Players race to answer questions written by the host. The first player to answer correctly wins the round and rolls the dice to move a token around a circular board. The first player to bring both tokens home wins. Pitch: answer first, roll the dice, and race your tokens home.

SE1 delivers the Express 5 + Sequelize 6 + PostgreSQL backend under `/api/v1`: accounts and roles, the host question bank, live sessions and gameplay, and the Library Game Hub endpoints (`/health`, `/game-info`, `/results`). SE2 will add the player/host web frontend that talks to this API.

## 2. Architecture

![Architecture](diagrams/architecture.png)

One request typically travels: Helmet and CORS → JSON body (or multipart for covers) → `/api/v1` router → optional Hub key or JWT `currentUser` → route + validators → controller → service → repository → Sequelize model → PostgreSQL. Controllers shape HTTP only; services own game rules; repositories talk to the database. Errors leave through the shared error handler as `{ "error": { "code", "message" } }`.

| Layer | Folder | Responsibility | Never |
|---|---|---|---|
| Routes | `src/routes` | Mount paths, wire middleware and validators to controllers | Business rules or SQL |
| Validators | `src/validators` | express-validator rules for bodies, params, and queries | Persist data or award scores |
| Controllers | `src/controllers` | Read request input, call one service, write status and JSON | Decide correctness, dice, or ownership logic |
| Services | `src/services` | Game rules, auth, scoring, bots, and transactions | Speak HTTP status codes as the primary job |
| Repositories | `src/repositories` | Load and save rows through models | Enforce quiz or dice rules |
| Models | `src/models` | Sequelize table views and associations | HTTP or Hub formatting |

## 3. Data

Seven tables: `users`, `hosts`, `question_sets`, `questions`, `sessions`, `session_players`, and `answers`. Column-level descriptions live in [data-dictionary.md](data-dictionary.md).

![ERD](diagrams/erd.png)

The database itself enforces uniqueness on school ID, email, host username, session code, nickname-per-room, and one answer per `(session, question_round, seat)`. CHECK constraints limit session status, seat colors, token positions (0–28), and question time limits (5–60). Foreign keys cascade or set null so deleting a set or session cleans related rows. Client-visible uniqueness for registration maps through `src/errors/constraint-map.js` (`users_school_id_*` / `uq_users_school_id` → `SCHOOL_ID_TAKEN`, email variants → `EMAIL_TAKEN`). Most session conflicts are caught in services before they hit the database.

## 4. Security

| Concern | Decision |
|---|---|
| Passwords | Stored with bcryptjs (10 rounds). Default Sequelize scope excludes `password_hash`. |
| Login and tokens | JWT HS256 bearer tokens (`sub` = user id, `role`). `currentUser` verifies the token then reloads the user from the database so role changes apply immediately. |
| Roles | `PLAYER` on register; `HOST` and `ADMIN` only via administrator `PATCH /users/{id}/role` (or deploy bootstrap). Admins cannot change their own role. |
| Input | express-validator on public bodies; multer limits covers to PNG/JPEG ≤ 1 MB with server-generated names. |
| Your game's trust boundary | The server owns timers, correctness, scores, die rolls, captures, bot takeover, and match end. Clients send only `question_id` / `choice_id` and roll token choice—never scores or answer keys. |
| Browsers (CORS) | Explicit `CORS_ORIGINS` allowlist; no `*` for authenticated browser clients. |
| The Hub | `GET /results` requires `X-Hub-Key` compared with a timing-safe check against `HUB_API_KEY`. |

## 5. Quality

Jest covers unit and HTTP suites under `tests/` (79 tests reported for the Week 14 check; current tree has on the order of 60+ `it` cases). Line coverage is about 87% (`npm run test:coverage`). The Postman collection under `docs/postman/` and the auth collection cover the Hub, accounts, question bank, and a full game journey (81 requests / 96 assertions on a fresh database). The automatic gate is `npm run check` (`scripts/ci-check.js`), also run in GitHub Actions.

## 6. Deployment

Render Blueprint `render.yaml` provisions a free Node web service `quiz-ludo-jlgerebit` and free Postgres `quiz-ludo-jlgerebit-db` in Singapore. Start command: `npm run start:render` (migrate → `create-admin.js` → `node src/server.js`). Live API: `https://quiz-ludo-jlgerebit.onrender.com/api/v1`. Free-plan services sleep after idle traffic, so the first request after a cold start can take tens of seconds. Demo seed passwords are never installed on Render.

## 7. Decisions and their reasons

| Decision | Reason | Alternative not taken |
|---|---|---|
| Polling + heartbeat instead of WebSockets | Fits the Hub kit layers and keeps the SE1 surface a plain HTTP API that any client can call. Cost: clients must poll session/question/leaderboard and send heartbeats every few seconds. | Socket.IO or SSE push for every game event |
| First correct answer earns a flat +100 | Makes classroom rounds easy to explain and fair under variable network lag. Cost: later correct answers get no points even if they were almost as fast. | Speed-based formula or shared points for all correct answers |
| Server bots fill empty seats on start | Guarantees a full 1–4 player board when a librarian starts with only one human. Cost: bots can win rounds and change Hub completion rules for taken-over seats. | Require four humans before start |
| Dual host identity (`users.role = HOST` plus `hosts` row) | Preserves early FK design for sets/sessions while adding JWT ownership for the question bank. Cost: the frontend must map a HOST account to a `host_id` when creating rooms. | Drop the `hosts` table and hang FKs only on `users` |
| Interim unauthenticated session create/start/close | Lets classroom demos open and close rooms without wiring host JWT ownership yet. Cost: anyone who knows a `host_id` and room code can start or close that room. | Require HOST bearer + ownership checks on every session control action |
| Question sets cycle after the last item | Keeps short library banks playable until someone homes both tokens. Cost: rounds can repeat content; answer uniqueness uses `question_round`, not set position alone. | End the match with `NO_MORE_QUESTIONS` when the set is exhausted |
