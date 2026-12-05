# Quiz Ludo Backend

Express 5 and Sequelize 6 backend scaffold for Quiz Ludo, a multiplayer quiz and
dice board game for classrooms and libraries.
Full name: John Lloye
CS313 Software Engineering 1 - Group 10 - Section 3-1

## Requirements

- Node.js 22+
- PostgreSQL 16+

## Setup

```powershell
npm install
Copy-Item .env.example .env
```

Set `DB_PASSWORD` in `.env`, then create and populate the database:

```powershell
npm run db:create
npm run db:migrate
npm run db:seed
npm run db:check
npm run dev
```

The API is mounted under `/api/v1`:

- `GET http://localhost:3001/api/v1/health`
- `GET http://localhost:3001/api/v1/game-info`

## API reference

- `http://localhost:3001/api/v1/docs/` opens Swagger UI to read and try the API.
- `http://localhost:3001/api/v1/openapi.json` serves the OpenAPI 3 specification.

In Swagger UI, log in through `/auth/login` and use the returned JWT with
**Authorize** to try protected operations. Library Game Hub operations use the
configured `HUB_API_KEY` instead.

- Live API: https://quiz-ludo-jlgerebit.onrender.com/api/v1
- Live Swagger UI: https://quiz-ludo-jlgerebit.onrender.com/api/v1/docs/

## Tests

Run the unit and HTTP test suites with:

```powershell
npm test
npm run test:coverage
```

Jest creates and rebuilds the isolated `<DB_NAME>_test` database before each run;
the development database is not used. The coverage command reports line coverage
in the terminal and writes an HTML report to `coverage/lcov-report/index.html`.

## Render deployment

Create a Blueprint from `render.yaml` and configure the prompted
`HUB_API_KEY`, `CORS_ORIGINS`, `ADMIN_SCHOOL_ID`, and `ADMIN_PASSWORD` values in
Render's dashboard. Keep those values out of the repository. `CORS_ORIGINS` is a
comma-separated allowlist of browser origins; do not use `*` for authenticated
browser clients.

The Render start command runs migrations, creates the initial administrator
idempotently, and starts the API. It does not run seeders, so local demo accounts
and passwords are never installed on the server. Render supplies `DATABASE_URL`;
when it is set outside tests, the individual `DB_HOST`, `DB_PORT`, `DB_NAME`,
`DB_USER`, and `DB_PASSWORD` settings are not required. Set `DB_SSL=true` only
when the database provider requires a TLS connection. Tests always use the local
database settings and the isolated `<DB_NAME>_test` database.

## Accounts and authentication

Passwords are stored as bcrypt hashes. Registering always creates a `PLAYER`;
only an administrator can change a user's role. Send login tokens as
`Authorization: Bearer <token>`.

| Verb | URL, after `/api/v1` | What it does | Success |
| --- | --- | --- | --- |
| POST | `/auth/register` | Register with `school_id`, `full_name`, `email`, and `password` | 201 |
| POST | `/auth/login` | Exchange a school ID and password for a bearer token | 200 |
| GET | `/auth/me` | Read the authenticated account | 200 |
| GET | `/users` | List accounts; administrator only | 200 |
| PATCH | `/users/{id}/role` | Set a user's role to `PLAYER`, `HOST`, or `ADMIN`; administrator only | 200 |

Development and test seed accounts use the password `Aklat-Demo-2026`:

| Role | School ID |
| --- | --- |
| Player | `SU-2024-0001` |
| Host | `SU-2024-0002` |
| Administrator | `SU-2099-0005` |

Demo credentials are for local/test use only. The demo-role seeder does not create
or promote accounts in production. Never use these credentials for a deployed
service.

## Question sets

Question-set list, read, and root CRUD endpoints remain public. Authenticated
`HOST` users who create a set own it; an unauthenticated create makes a shared set.
Nested question management and cover uploads require the owning host's bearer token.
The seeded demo host account is linked to the `SU-2024-0002` HOST user.

| Verb | URL, after `/api/v1` | What it does | Success |
| --- | --- | --- | --- |
| GET | `/question-sets?page=2&limit=10&sort=title&order=asc&q=history` | Search and sort question sets; returns `{ "data": [...], "meta": { "page", "limit", "total", "pages" } }` | 200 |
| POST | `/question-sets` | Create a set; send `title`, and optionally `description` and `category` | 201 |
| GET | `/question-sets/{id}` | Read one set as `{ "question_set": {...} }` | 200 |
| PATCH | `/question-sets/{id}` | Change one or more of `title`, `description`, and `category` | 200 |
| DELETE | `/question-sets/{id}` | Delete a set | 204 |
| GET | `/question-sets/{id}/questions` | List the owning host's questions with choices | 200 |
| POST | `/question-sets/{id}/questions` | Add a question; exactly one choice must be correct | 201 |
| PATCH | `/question-sets/{id}/questions/{questionId}` | Edit an owned question | 200 |
| DELETE | `/question-sets/{id}/questions/{questionId}` | Delete an owned question | 204 |
| PUT | `/question-sets/{id}/cover` | Upload one PNG/JPEG cover in the multipart `cover` field (maximum 1 MB) | 200 |

For example, create a set with:

```json
{
  "title": "Philippine History",
  "description": "Questions about Philippine history.",
  "category": "History"
}
```

An omitted category uses the database default, `General`. A description may be
`null`. Pagination defaults to page 1 with 10 items; the maximum page size is 50.
Sorting is restricted to `question_set_id`, `title`, `category`, and `created_at`.
Search (`q`) matches the title, category, or description; an empty search returns
the normal list. Invalid query or question data returns 400; a missing ID returns
404.

Nested question operations require the bearer token of the owning `HOST`. Send
choices as an array of 2 to 4 objects with `text` and boolean `is_correct` fields;
exactly one `is_correct` must be `true`. `time_limit_sec` is 5 to 60 seconds and
defaults to 15. Question and set writes are transactional. Once any game session
references a question set, its set details, questions, and cover are frozen and
updates return 409.

Uploaded covers receive server-generated filenames and are served from
`/uploads/covers/`. The API accepts only PNG/JPEG content and does not use a
client-supplied filename.

## Sessions and players

Joining or rejoining a session requires a bearer token; the authenticated account
identifies the player. Create/start/close operations do not yet verify host
ownership: session creation takes a `host_id` from the request body. This is an
interim classroom API contract, not production authorization.

| Verb | URL, after `/api/v1` | What it does | Success |
| --- | --- | --- | --- |
| POST | `/sessions` | Create a waiting game with `host_id` and `question_set_id`; returns a unique six-digit `code` | 201 |
| GET | `/sessions/{code}` | Read game status and current game fields | 200 |
| PATCH | `/sessions/{code}` | Start with `{"action":"start"}`, close with `{"action":"close"}`, or advance using the next `{"current_position":2}` | 200 |
| POST | `/sessions/{code}/players` | Join with `{"nickname":"..."}` and a bearer token; a repeat join by the same user rejoins their seat | 201 / 200 |
| GET | `/sessions/{code}/players` | List player seats and scores | 200 |
| POST | `/sessions/{code}/players/heartbeat` | Mark an authenticated human player's activity | 200 |
| DELETE | `/sessions/{code}/players/me` | Leave a running match; a bot takes over the seat | 200 |
| GET | `/sessions/{code}/question` | Read the current question and choice IDs without the answer key | 200 |
| POST | `/sessions/{code}/answers` | Submit only `question_id` and `choice_id` with a bearer token | 201 |
| POST | `/sessions/{code}/roll` | The round winner rolls and moves `auto`, `token_1`, or `token_2` | 200 |
| GET | `/sessions/{code}/leaderboard?limit=10` | Read the race ranking, progress, score, and tokens home | 200 |

A game starts in `waiting`. At least one player must join before it can start; up to
four seats are assigned Red, Green, Yellow, and Blue. Starting fills empty seats with
bots and starts at question one. New players cannot join after the game starts; an
existing player may rejoin using the same authenticated identity unless a bot has
taken over that seat. Nicknames are unique within a room and 2 to 20 characters long.
Closing a waiting or playing game changes its status to `ended`. Repeating a start or
close action is safe. A game code that does not exist returns 404; invalid requests
return 400; full or invalid-state games return 409.

Question choices use zero-based `choice_id` values. A player submits only
`question_id` and `choice_id`; the server records the question start time and elapsed
response time. Client-supplied scores, correctness, and timing are rejected. The
server never returns correctness in the current-question response. Each player can
answer once per question round. Wrong and late answers score zero; the first correct
answer earns 100 points and becomes the only player allowed to roll. Later correct
answers earn no points. If nobody answers correctly before time expires, the server
starts the next question. After the last question, the set cycles back to its first
question, with a new round identity so a player can answer it again.

The server generates a die result from 1 to 6. A winner who does not roll within 12
seconds, or a bot winner, is moved automatically using their furthest-progress token.
Tokens progress from base (0) through the 27-square ring and home (28). Landing on an
opponent on a non-safe square sends that token to base and awards 50 points; reaching
home awards 200 points. The Red, Green, Yellow, and Blue starts are safe. The first
player with both tokens home wins immediately. A host close or a match with no human
players ends without a winner.

Bots answer after a random delay of 2.5 to 11.5 seconds and have a 60% chance of
choosing correctly. A human seat inactive for 20 seconds is taken over by a bot; a
leaving human's seat is also taken over. The host can read `last_event` from the
session response for the latest game event. Player clients send a heartbeat while
they remain active in a match.

For `/results`, a player is completed if they are human when the match ends and
submitted at least one answer. A seat taken over by a bot is excluded from human
results. The leaderboard ranks by tokens home, then score; it also reports progress
as a percentage. Players tied on both ranking fields share a competition rank
(1, 2, 2, 4).

To try the API, import
[`postman/quiz-ludo-auth.postman_collection.json`](./postman/quiz-ludo-auth.postman_collection.json).
Run the three requests in its **Log in** folder first, then run **Question bank** and
**Play a whole game** in order. The collection covers account and question-bank
validation, file upload fixtures, two player seats, question rounds, scoring, rolling,
the leaderboard, and a completed game found through `/results?since=`. The full
collection contains 81 saved requests and reads the Hub key from the `hubKey`
environment variable.

`db:check` reports row counts for every table and exits unsuccessfully if any table is
empty. Set `EXPECTED` to a non-empty value in `.env` to allow empty tables during
development.

## Tables

The migrations live in `db/migrations` and the seed data in `db/seeders`. One migration
per table, in the order of the ERD in `docs/`.

## The game

Quiz Ludo is a classroom and library game for 1 to 4 players. A teacher or librarian
is the host: the host writes the questions, opens a room and projects the host screen
for the class. Players join on their own phones or laptops with a six digit code and a
nickname. A question appears, everybody answers once, the first correct answer wins the
round and rolls the dice, and the first player to bring both tokens home wins the match.
