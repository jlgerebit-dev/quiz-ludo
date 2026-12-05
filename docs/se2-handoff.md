# SE2 handoff: building the Quiz Ludo frontend

## Connection

| Item | Value |
|---|---|
| Base URL (production) | https://quiz-ludo-jlgerebit.onrender.com/api/v1 |
| Base URL (local) | http://localhost:3001/api/v1 |
| Contract | Hub Contract v1.3; Swagger UI at `/docs/`, `src/docs/openapi.yaml` |
| CORS | Put the frontend origin in `CORS_ORIGINS` (comma-separated). Local Vite default: `http://localhost:5173`. Add the deployed SPA origin before release. Do not use `*`. |
| Login | `POST /auth/login` with `school_id` and `password`. Store the returned JWT (memory or `sessionStorage`). Send `Authorization: Bearer <token>` on every protected call. On `401 AUTH_REQUIRED`, clear the token and return to the login screen. |
| First request | The free Render service sleeps when idle. Expect a cold start of about 30–60 seconds on the first hit after inactivity; show a “waking server” message and retry `/health` before treating it as down. |

## Screens and the endpoints they use

| Screen | Endpoints |
|---|---|
| Register / Login / Me | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Host question bank | `GET/POST /question-sets`, `GET/PATCH/DELETE /question-sets/{id}`, nested `.../questions`, `PUT .../cover` (HOST bearer; map account → `host_id` via linked host profile) |
| Lobby (create / join by code) | `POST /sessions` (`host_id`, `question_set_id`), `GET /sessions/{code}`, `POST /sessions/{code}/players`, `GET /sessions/{code}/players`, `PATCH /sessions/{code}` with `action: start` |
| Live game (host projector + player phones) | `GET /sessions/{code}`, `GET .../question`, `POST .../answers`, `POST .../roll`, `POST .../players/heartbeat`, `DELETE .../players/me`, `GET .../leaderboard`, `PATCH ...` with `action: close` |
| Admin roles | `GET /users`, `PATCH /users/{id}/role` (ADMIN bearer) |
| Library Game Hub (integration check) | `GET /health`, `GET /game-info`, `GET /results?since=` with `X-Hub-Key` |

## Known limits and the SE2 backlog

1. **No SPA in this repo** — SE1 is API-only. Build a responsive host projector screen and player phone UI that poll during `playing` and send heartbeats while a human is seated.
2. **Harden host ownership** — require a HOST bearer for session create/start/close and for root question-set PATCH/DELETE; stop trusting raw client `host_id` without proving the JWT owns that host row.
3. **Realtime or smarter polling** — replace blind polling with short intervals driven by `last_event`, or add WebSockets/SSE so dice and scores update without hammering the free Render instance.
4. **HOST JWT ↔ `host_id` mapping** — after login as HOST, resolve or create the linked `hosts` row so the lobby create form never asks the user for a numeric `host_id`.
5. **Schema cleanup** — drop or stop writing legacy `sessions.q_started_at`; gameplay already uses `question_started_at`.
6. **Production auth polish** — keep demo passwords out of production; document admin bootstrap only through `ADMIN_SCHOOL_ID` / `ADMIN_PASSWORD` on deploy.
