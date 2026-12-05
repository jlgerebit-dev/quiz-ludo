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
- Dates worked: Dec 4, 2026 · Time spent: 2 hours.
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
- Dates worked: Dec 5, 2026 · Time spent: 3 hours
- Goal: Implement server-owned question rounds, scoring, the Ludo board turn, and
  game results, then prove a Postman-played match appears in `/results`.
- What I built: Added question start timestamps and answer persistence to the gameplay
  model; current-question, answer, roll, leave, and leaderboard API operations; atomic
  first-correct scoring; server-generated dice, token movement, safe squares, captures,
  home points, and match completion. Starting fills empty seats with bots. A scheduler
  handles bot answers, expired questions and rolls, 20-second inactivity takeover, and
  ending a match after all human players leave. Results treat a human as completed
  after at least one answer if they are still human when the game ends. Extended the
  single Postman collection to 81 requests, including a complete match and a Hub
  results lookup.
- Evidence: Gameplay API and unit tests passed. The `Play a whole game` Postman
  journey passed as part of the 81-request collection and found completed game
  958626 in `/results` with two completed players.
- Problem I hit: The database already had a legacy numeric question-start field and
  answer-round uniqueness, while the Sequelize session model did not include the
  existing winner/roll state.
- How I solved it: Added a forward-only migration for a question timestamp and bot
  action deadline, aligned the model with the pre-existing turn fields, and used a
  monotonically increasing round position so the set can repeat without allowing a
  player to answer twice in one round.
- Decision I made and why: Kept the gameplay brief's fixed +100 for the first correct
  answer, rather than the rubric's optional speed formula. Repeated the set after its
  last question, as gameplay.md requires, rather than returning the rubric's
  `NO_MORE_QUESTIONS`; a new round identity allows each player one answer in every
  repeated occurrence.
- Changes to my design set: I did not change or drop a rule from gameplay.md. I
  followed its repeat-the-set rule instead of the M3 rubric's
  `NO_MORE_QUESTIONS` behavior after the last question, because gameplay.md is the
  chosen specification. The implementation is backend-only; this repository does
  not include a frontend.
- What I would explain to a classmate: A client cannot be trusted to report its
  response time, correctness, or dice roll. The server owns the question timer,
  checks each choice against the stored answer, and generates the dice result. I
  also lock the game while processing an answer, so simultaneous correct answers
  cannot both receive the first-correct points. Keeping the round counter separate
  from the question's position lets the set repeat without treating a later repeat
  as an already-answered round.
- Verification: `npm test` passed (75 tests). The fresh-database Week 13 check
  passed all 39 checks; line I passed all 81 Postman requests and 96 assertions,
  and line J found the completed collection-played game 958626 with two
  completed players.

## M4 · Automated tests and server preparation
- Dates worked: Dec 5, 2026 · Time spent: not recorded.
- Goal: Prepare a safe Render startup and meet the Week 14 automated-test and
  coverage requirements.
- What I built: Added Helmet security headers, one-hop proxy trust, and explicit
  CORS allowlisting. The database config accepts `DATABASE_URL` and opt-in `DB_SSL`
  for deployment while tests keep using the isolated local `<DB_NAME>_test`.
  Render startup now runs migrations, creates the initial administrator if needed,
  and starts the server without running seeders. Added project-specific Blueprint
  names, full-source Jest coverage reporting, a database-config unit test, an
  unseated-answer no-write unit test, a security-header HTTP test, and README
  instructions for tests and deployment.
- Evidence: Local commits `e2e8ff8` on `feature/deploy-prep` and `2be324f` on
  `feature/tests`; the branches are chained in that order. No merge or push was
  performed.
- Problem I hit: The production blueprint referenced `npm run start:render`, but
  that script did not exist, and the database config required five separate
  connection values even when a provider supplied `DATABASE_URL`. Coverage also
  did not explicitly include every source file.
- How I solved it: Added a start script that runs migrations and the idempotent
  admin initializer before starting the API, never the demo seeders. Production
  can use the database URL, but tests deliberately ignore it and retain their
  separate local test database. Jest now collects coverage from all `src` files
  except the server entry point.
- Decision I made and why: Left database TLS opt-in through `DB_SSL=true`, so local
  PostgreSQL does not require SSL while providers that require TLS can enable it.
  Kept the M4 changes in two dependent local branches so each step can be reviewed
  separately; I left the merge to GitHub.
- Changes to my design set: None.
- What I would explain to a classmate: HTTP tests send real requests through the
  Express middleware and route stack, while unit tests replace repositories to
  check service rules in isolation. Coverage measures which source lines ran, not
  whether those lines were correct. Jest rebuilds the test-only database so its
  setup cannot wipe development data.
- Verification: `npm run test:coverage` passed (79 tests, 87.04% line coverage).
  The fresh-database Week 14 check passed all 45 checks, including line K (79 tests,
  at least 60% coverage) and line L (listed origins allowed, unlisted origins
  refused). A production-mode Render startup rehearsal on a disposable local
  database passed migrations, `/health`, and administrator login without loading
  demo seed data.

## M5 · API documentation and deployment
- Dates worked: Dec 5, 2026 · Time spent: not recorded.
- Goal: Publish an accurate, usable contract for the API and make it available
  through the running service.
- What I built: Mounted public Swagger UI at `/api/v1/docs/` and the OpenAPI 3
  document at `/api/v1/openapi.json` before authentication middleware. Replaced
  the starter contract with documentation for 31 operations across the Hub,
  accounts, users, question sets, sessions, and gameplay. Added shared schemas,
  JWT and Hub-key security schemes, examples, validation rules, and error
  responses. Added HTTP tests for operation coverage, required schemas and
  authentication, Swagger UI assets, and the Content Security Policy. Documented
  how to use the API reference in the README.
- Evidence: `npm test -- tests/api/docs.api.test.js` passed all four API tests.
  In Swagger UI, login succeeded and the authorized `GET /auth/me` operation
  returned 200 using the isolated test database.
- Problem I hit: The local development database is behind the checked-in
  migrations and the running gameplay scheduler reported a missing
  `question_round` column.
- How I solved it: Checked migration status without changing the development
  database, then used the isolated test database for browser verification. The
  API reference itself loaded successfully and the protected request worked.
- Decision I made and why: Kept Helmet's existing Content Security Policy rather
  than allowing inline scripts; the Swagger UI assets load from the service
  itself. I did not apply pending migrations to the development database.
- Changes to my design set: None.
- What I would explain to a classmate: OpenAPI gives API consumers a machine-
  readable contract, while Swagger UI renders that same contract into an
  interactive reference. JWT authentication protects player and host operations;
  the Hub uses its own API key.
- Verification: The documentation API tests passed (4 tests). Browser checks
  returned 200 for `/api/v1/docs/`, `/auth/login`, and authenticated `/auth/me`.
  The development database was left unchanged.

## M6 · The SE1 portfolio and the release

## M7 · The Test Report
