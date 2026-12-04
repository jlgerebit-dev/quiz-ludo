# Development journey: Quiz Ludo API

Student: John Llyod Gerebit · Section: 3-1 · Group: 10

One entry per milestone, written the week you did it. Newest at the bottom.

## M1 · Accounts, passwords and tokens
- Dates worked: Dec 4, 2026 · Time spent: 30 minutes
- Goal: Prepare the repository and environment for the authentication milestone.
- What I built: Installed the Weeks 12–18 kit dependencies, moved `sequelize-cli`
  into production dependencies for Render, configured JWT and CORS environment
  settings, and kept the generated local JWT secret out of Git.
- Evidence: [PR #4](https://github.com/jlgerebit-dev/quiz-ludo/pull/4) ·
  [setup commit `2bc59de`](https://github.com/jlgerebit-dev/quiz-ludo/commit/2bc59dedf520c6de2ba9bf90e6f2bbbb26792224)
- Problem I hit: Render installs production dependencies without development
  dependencies, but `sequelize-cli` was initially listed as a development dependency.
- How I solved it: Used `npm install --save-prod sequelize-cli` to move it to
  `dependencies`, then verified its production dependency placement.
- Decision I made and why: Set login tokens to expire after one hour and allow the
  local Vite origin. This limits how long a stolen token remains useful, at the
  cost of requiring users to log in again, and keeps browser access scoped to the
  development frontend.
- Changes to my design set: None.
- What I would explain to a classmate: A JWT is signed, not encrypted. The server
  keeps the signing secret private and checks the signature when a client sends a
  bearer token.

## M2 · The question bank

## M3 · Gameplay

## M4 · Automated tests and server preparation

## M5 · API documentation and deployment

## M6 · The SE1 portfolio and the release

## M7 · The Test Report
