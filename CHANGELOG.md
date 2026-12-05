# Changelog

All notable changes, newest first.

## [1.3.0] (Weeks 15 to 16): API documentation and SE1 portfolio
- Added Swagger UI at `/api/v1/docs/` and an OpenAPI 3 specification at
  `/api/v1/openapi.json`, documenting 31 operations across the Hub, accounts,
  users, question sets, sessions, and gameplay APIs.
- Documented JWT bearer and Hub-key authentication, request and response schemas,
  validation rules, examples, and error responses. Added API tests for the
  specification, route coverage, Swagger UI, and its security headers.
- Verified Swagger login and the protected `/auth/me` operation in a browser using
  the isolated test database.
- Added `docs:dictionary` and `docs:api` npm scripts. Generated
  `docs/data-dictionary.md` from the live schema and `docs/api-reference.md` from
  `src/docs/openapi.yaml` (version aligned with `package.json` 1.3.0).
- Filled the SE1 portfolio docs: technical specification (purpose, layers, data,
  security, quality, deployment, and six design decisions), user guide by role,
  and SE2 handoff (live URL, CORS, screens ↔ endpoints, known limits, backlog).
- Updated the six diagrams under `docs/diagrams/` (use case, class, sequence,
  activity, ERD, architecture) to match the built API.
- Restructured `README.md` into the portfolio layout: live API and CI badge,
  documentation index, tech stack, setup, environment variables, Hub and module
  endpoints, gameplay, demo accounts, tests, Render deployment, and database
  scripts.

## [1.2.1] (Week 14): automated tests and server preparation
- Added Helmet security headers, one-hop proxy trust, and explicit CORS origin
  allowlisting.
- Added `DATABASE_URL` support and opt-in `DB_SSL` for deployment while keeping
  Jest on its isolated local `<DB_NAME>_test` database.
- Added a Render start command that runs migrations, creates the initial admin
  idempotently, and starts the API without running demo seeders. Replaced the
  Blueprint placeholder names with project-specific service/database names.
- Added full-source Jest coverage configuration and `npm run test:coverage`.
  Added database configuration, unseated-answer, and security-header tests, and
  documented test and Render setup in the README.
- Verified 79 tests pass with 87.04% line coverage; the fresh-database Week 14
  automatic check passed all 45 checks, including K and L.

## [1.2.0] (Week 13): question bank and gameplay
- Added paginated, searchable question-set listings with an allow-listed sort order
  and consistent data/metadata responses.
- Added authenticated, owner-only nested question management with eager-loaded
  choices, exact-one-correct-choice validation, transactional writes, and frozen
  question sets once referenced by a game.
- Linked host profiles to authenticated accounts and added safe PNG/JPEG cover
  uploads with server-generated names, content checks, and a 1 MB size limit.
- Added server-owned gameplay APIs for question rounds, answer submission, scoring,
  dice rolls, token movement, captures, leaderboards, and player activity.
- Added bot seats and scheduled bot turns, question/roll timeouts, inactive-player
  takeover, and match completion. Correct answers award 100 points to the first
  player; the question set repeats after its final question.
- Extended the Postman collection with a complete game-to-Hub-results journey;
  it now passes 81 requests and 96 assertions on a fresh database. Added gameplay
  API/unit tests, upload fixtures, and updated the API and user documentation.

## [1.1.0] (Week 12): authentication and authorization
- Added bcrypt password storage, validated registration and login, JWT bearer
  authentication, and a sanitized `/auth/me` endpoint. Registration always assigns
  the `PLAYER` role, and invalid login responses do not reveal whether an account
  exists.
- Added administrator-only user listing and role changes, including protection
  against administrators demoting themselves. Roles are read from the database on
  each authenticated request so role changes take effect immediately.
- Added a password migration and development/test demo-account seeders. Production
  seed runs do not set demo passwords or create a demo administrator.
- Switched session-player joins from the legacy `X-Demo-User` header to bearer-token
  identity and updated the session Postman collection.
- Added a 36-request authentication Postman collection, Jest unit and API tests,
  and isolated the Jest database as `<DB_NAME>_test`.
- Documented authentication and demo-account use in the README and development
  journey.

## 1.0.0 (Weeks 10 to 11): foundation
- Set up the Express and Sequelize API with PostgreSQL migrations for the game schema.
- Added sample seed data and the Library Game Hub results endpoint.
- Documented the game and initial database setup in the README.
