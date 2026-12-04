# Quiz Ludo Backend

Express 5 and Sequelize 6 backend scaffold for Quiz Ludo, a multiplayer quiz and
dice board game for classrooms and libraries.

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

Question-set endpoints are currently unauthenticated. Any caller can create, edit,
or delete any set, including the seeded shared sets.

| Verb | URL, after `/api/v1` | What it does | Success |
| --- | --- | --- | --- |
| GET | `/question-sets` | List question sets as `{ "question_sets": [...] }` | 200 |
| POST | `/question-sets` | Create a set; send `title`, and optionally `description` and `category` | 201 |
| GET | `/question-sets/{id}` | Read one set as `{ "question_set": {...} }` | 200 |
| PATCH | `/question-sets/{id}` | Change one or more of `title`, `description`, and `category` | 200 |
| DELETE | `/question-sets/{id}` | Delete a set | 204 |

For example, create a set with:

```json
{
  "title": "Philippine History",
  "description": "Questions about Philippine history.",
  "category": "History"
}
```

An omitted category uses the database default, `General`. A description may be
`null`. Invalid input returns 400; a missing question-set ID returns 404.

## Sessions and players

Joining or rejoining a session requires a bearer token; the authenticated account
identifies the player. Create/start/close operations do not yet verify host
ownership: session creation takes a `host_id` from the request body. This is an
interim classroom API contract, not production authorization.

| Verb | URL, after `/api/v1` | What it does | Success |
| --- | --- | --- | --- |
| POST | `/sessions` | Create a waiting game with `host_id` and `question_set_id`; returns a unique six-digit `code` | 201 |
| GET | `/sessions/{code}` | Read game status and current game fields | 200 |
| PATCH | `/sessions/{code}` | Start with `{"action":"start"}` or close with `{"action":"close"}` | 200 |
| POST | `/sessions/{code}/players` | Join with `{"nickname":"..."}` and a bearer token; a repeat join by the same user rejoins their seat | 201 / 200 |
| GET | `/sessions/{code}/players` | List player seats and scores | 200 |

A new game starts in `waiting`. At least one player must join before it can start.
The first four players are assigned Red, Green, Yellow, and Blue. New players cannot
join after the game starts, but an existing player may rejoin using the same
authenticated identity. Closing a waiting or playing game changes its status to
`ended`. Repeating a start or close action is safe. A game code that does not exist
returns 404; invalid requests return 400; full or invalid-state games return 409.

To try authentication, import
[`postman/quiz-ludo-auth.postman_collection.json`](./postman/quiz-ludo-auth.postman_collection.json)
and run the three requests in its **Log in** folder first. To try the session API,
import [`docs/postman/quiz-ludo.postman_collection.json`](./docs/postman/quiz-ludo.postman_collection.json)
and run its **Log in** folder before the game requests.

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
