# Changelog

All notable changes, newest first.

## [x.y.z] (Weeks 15 to 16): [Your summary]
- [Your change]

## [x.y.z] (Week 14): [Your summary]
- [Your change]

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
