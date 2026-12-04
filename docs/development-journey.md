# Development journey: Quiz Ludo API

Student: John Llyod Gerebit · Section: 3-1 · Group: 10

One entry per milestone, written the week you did it. Newest at the bottom.

## M1 · Accounts, passwords and tokens
- Dates worked: Dec 4, 2026 · Time spent: 2 hours.
- Goal: Prepare the repository and environment, then implement the Week 12 account and authentication requirements.
- What I built: Installed the Weeks 12–18 kit dependencies, moved `sequelize-cli`
  into production dependencies for Render, configured JWT and CORS environment
  settings, and kept the generated local JWT secret out of Git. Implemented
  bcrypt password hashing; registration and login; JWT bearer-token authentication;
  sanitized `/auth/me` responses; and administrator-only user listing and role
  changes. New accounts are always players, failed login responses do not disclose
  whether a school ID exists, and administrators cannot demote themselves. Added a
  password migration and development/test-only demo credentials, changed session
  joins to use bearer tokens, isolated Jest on a separate test database, wrote
  unit/API tests, and exported a 36-request authentication Postman collection.
- Evidence: [PR #4](https://github.com/jlgerebit-dev/quiz-ludo/pull/4) ·
  [setup commit `2bc59de`](https://github.com/jlgerebit-dev/quiz-ludo/commit/2bc59dedf520c6de2ba9bf90e6f2bbbb26792224) ·
  [authentication commit `f02a267`](https://github.com/jlgerebit-dev/quiz-ludo/commit/f02a267)
- Problem I hit: Render installs production dependencies without development
  dependencies, but `sequelize-cli` was initially listed as a development dependency.
  The existing Jest setup also described a separate test database but actually
  pointed to the development database, which its reset script could erase.
- How I solved it: Used `npm install --save-prod sequelize-cli` to move it to
  `dependencies`, then configured tests to use a distinct `<DB_NAME>_test` database
  and only ignore a confirmed “already exists” database-creation error.
- Decision I made and why: Set login tokens to expire after one hour and allow the
  local Vite origin. This limits how long a stolen token remains useful, at the
  cost of requiring users to log in again, and keeps browser access scoped to the
  development frontend. Seeded demo passwords and the demo administrator are
  limited to non-production environments, so deployment does not create a shared
  production credential.
- Changes to my design set: None.
- What I would explain to a classmate: A JWT is signed, not encrypted. The server
  keeps the signing secret private and checks the signature when a client sends a
  bearer token. Role checks use the current database account, so a role change
  applies to an existing token without waiting for it to expire.
- Verification: `npm test` passed (40 tests), the isolated Week 12 check passed
  (38 checks), session tests passed (2 tests), and the GitHub check for PR #4 passed.

## M2 · The question bank
- Dates worked: Dec 4, 2026 · Time spent: not recorded.
- Goal: Build the Week 13 first-half question bank with safe listing, nested content,
  and image uploads.
- What I built: Added page/limit pagination, allow-listed sorting, and optional
  search for question sets. Linked host profiles to authenticated HOST users and
  implemented owner-only question listing and CRUD with eager-loaded choices,
  transactions, and exactly one correct choice. Question sets become read-only
  after a game references them. Added owner-only PNG/JPEG cover uploads with
  generated filenames, content-signature checks, and a 1 MB limit. Added an
  automated Question bank Postman folder and API tests.
- Evidence: [M2 pull request](https://github.com/jlgerebit-dev/quiz-ludo/pull/5) ·
  [M2 commits](https://github.com/jlgerebit-dev/quiz-ludo/commits/feature/question-bank)
- Problem I hit: Host records and authenticated user accounts were separate tables,
  so a role check alone could not prove who owned a question set.
- How I solved it: Added a nullable unique foreign-key link from hosts to users and
  linked the seeded demo host to the seeded HOST account. New HOST users get a
  profile when they create an owned set.
- Decision I made and why: Treat any game session reference as a freeze, including
  waiting games, and serialize session creation with question edits using a lock on
  the set. This prevents a concurrent game from starting with a partially changed
  question bank.
- Changes to my design set: None.
- What I would explain to a classmate: Store the correct choice as an index in the
  database, but present each choice with an explicit `is_correct` flag in the host
  API. A single correct index and request validation keep the answer unambiguous.
- Verification: `npm test` passed (58 tests); the isolated Week 12 check passed
  (38 checks, including all 59 Postman requests and 74 assertions); and the
  existing question-set and session API tests passed (4 tests).

## M3 · Gameplay

## M4 · Automated tests and server preparation

## M5 · API documentation and deployment

## M6 · The SE1 portfolio and the release

## M7 · The Test Report
