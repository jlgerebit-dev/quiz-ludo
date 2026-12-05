# Data dictionary

Generated from the database by `npm run docs:dictionary` on 2026-12-05, then described by hand.

### `answers`

One submitted choice for one player in one question round of a live game.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `answer_id` | integer | no | auto number | ; PK | Primary key for a single answer row. |
| `session_id` | integer | no |  | ; FK REFERENCES sessions(session_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_answers_session_question_player) | The game this answer belongs to. |
| `question_id` | integer | no |  | ; FK REFERENCES questions(question_id) ON UPDATE CASCADE ON DELETE CASCADE | The question that was shown when the player answered. |
| `q_index` | integer | no |  | ; UNIQUE (uq_answers_session_question_player) | Stores the session `question_round` so a player can answer the same set question again after the set cycles. |
| `session_player_id` | integer | no |  | ; FK REFERENCES session_players(session_player_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_answers_session_question_player) | The seat that submitted this answer. |
| `choice_index` | integer | no |  |  | Zero-based index into the question's choices that the player picked. |
| `is_correct` | boolean | no |  |  | Whether the server scored this choice as correct for that question. |
| `response_time_ms` | integer | no |  |  | Milliseconds from `question_started_at` until the answer arrived; computed by the server. |
| `created_at` | timestamp with time zone | no | `now()` |  | When the answer row was stored. |

### `hosts`

Legacy host profile used as the foreign-key owner of question sets and sessions. Linked to a JWT `HOST` user when present.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `host_id` | integer | no | auto number | ; PK | Primary key for the host profile. |
| `username` | character varying(50) | no |  | ; UNIQUE (uq_hosts_username) | Unique display username for the host profile. |
| `password_hash` | character varying(255) | no |  |  | Legacy hash; JWT login uses `users.password_hash` instead. Filled with a dummy value when auto-created for a HOST user. |
| `created_at` | timestamp with time zone | no | `now()` |  | When the host profile was created. |
| `user_id` | integer | yes |  | UNIQUE (uq_hosts_user_id); FK REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL | Optional link to the authenticated account that owns this host profile. |

### `question_sets`

A named bank of quiz questions prepared by a host (or a shared sample set with no host).

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `question_set_id` | integer | no | auto number | ; PK | Primary key for the question set. |
| `host_id` | integer | yes |  | FK REFERENCES hosts(host_id) ON UPDATE CASCADE ON DELETE CASCADE | Owning host; null means a shared/sample set. |
| `title` | character varying(160) | no |  |  | Short name shown in listings and on the Hub card. |
| `description` | text | yes |  |  | Optional longer blurb for the set. |
| `category` | character varying(60) | no | `'General'` |  | Topic label used for search and sorting. |
| `created_at` | timestamp with time zone | no | `now()` |  | When the set was created. |
| `cover_url` | character varying(255) | yes |  |  | Public path to an uploaded PNG/JPEG cover under `/uploads/covers/`. |

### `questions`

One multiple-choice item inside a question set.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `question_id` | integer | no | auto number | ; PK | Primary key for the question. |
| `question_set_id` | integer | no |  | ; FK REFERENCES question_sets(question_set_id) ON UPDATE CASCADE ON DELETE CASCADE | Parent question set. |
| `question_text` | text | no |  |  | The prompt shown to players. |
| `choices_json` | text | no |  |  | JSON array of 2–4 choice strings stored as text. |
| `correct_index` | integer | no |  |  | Zero-based index of the correct choice; never returned on the public gameplay question endpoint. |
| `time_limit_sec` | integer | no | `15` | ; CHECK (ck_questions_time_limit_sec) | Seconds allowed to answer; constrained to 5–60. |
| `created_at` | timestamp with time zone | no | `now()` |  | When the question was created. |

### `session_players`

One seat in a room: a human account, a bot, or a human seat taken over by a bot.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `session_player_id` | integer | no | auto number | ; PK | Primary key for the seat. |
| `session_id` | integer | no |  | ; FK REFERENCES sessions(session_id) ON UPDATE CASCADE ON DELETE CASCADE; UNIQUE (uq_session_players_session_user); UNIQUE (uq_session_players_session_nickname) | The room this seat belongs to. |
| `user_id` | integer | yes |  | FK REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL; UNIQUE (uq_session_players_session_user) | Authenticated account for a human seat; null for pure bots. |
| `nickname` | character varying(40) | no |  | ; UNIQUE (uq_session_players_session_nickname) | Display name unique within the room (API allows 2–20 characters). |
| `color` | character varying(10) | no |  | ; CHECK (ck_session_players_color) | Board color: Red, Green, Yellow, or Blue. |
| `score` | integer | no | `0` |  | Points from first-correct answers, captures, and tokens home. |
| `token_1_pos` | integer | no | `0` | ; CHECK (ck_session_players_token_1_pos) | First token progress: 0 base, 1–27 ring, 28 home. |
| `token_2_pos` | integer | no | `0` | ; CHECK (ck_session_players_token_2_pos) | Second token progress with the same 0–28 scale. |
| `is_bot` | boolean | no | `false` |  | True for bot seats or human seats taken over after leave/inactivity. |
| `last_seen` | double precision | yes |  |  | Epoch milliseconds of the last heartbeat from a human seat. |
| `joined_at` | timestamp with time zone | no | `now()` |  | When the seat joined the room. |
| `bot_action_at` | double precision | yes |  |  | Epoch milliseconds when a bot should answer or roll next. |

### `sessions`

One live or finished game room identified by a six-digit join code.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `session_id` | integer | no | auto number | ; PK | Primary key for the room. |
| `code` | character varying(6) | no |  | ; UNIQUE (uq_sessions_code) | Unique six-digit join code shared with players. |
| `host_id` | integer | no |  | ; FK REFERENCES hosts(host_id) ON UPDATE CASCADE ON DELETE CASCADE | Host profile that opened the room. |
| `question_set_id` | integer | no |  | ; FK REFERENCES question_sets(question_set_id) ON UPDATE CASCADE ON DELETE CASCADE | Question bank used for this match. |
| `status` | character varying(10) | no | `'waiting'` | ; CHECK (ck_sessions_status) | Lifecycle: waiting, playing, or ended. |
| `current_question_index` | integer | no | `0` |  | Index into the question set for the active question. |
| `q_started_at` | double precision | yes |  |  | Legacy leftover column; gameplay uses `question_started_at` instead. |
| `round_winner_id` | integer | yes |  | FK REFERENCES session_players(session_player_id) ON UPDATE CASCADE ON DELETE SET NULL | Seat that answered first correctly and may roll. |
| `roll_pending` | boolean | no | `false` |  | True while the round winner still needs to roll. |
| `roll_deadline` | double precision | yes |  |  | Epoch milliseconds when the server will auto-roll if needed. |
| `last_event` | character varying(255) | yes |  |  | Short label of the latest gameplay event for the host display. |
| `last_die` | integer | yes |  |  | Most recent die face (1–6) rolled in this room. |
| `winner_nickname` | character varying(40) | yes |  |  | Nickname of the player who brought both tokens home, if any. |
| `started_at` | timestamp with time zone | yes |  |  | When the host started the match. |
| `ended_at` | timestamp with time zone | yes |  |  | When the match ended (winner, close, or no humans left). |
| `created_at` | timestamp with time zone | no | `now()` |  | When the waiting room was created. |
| `question_round` | integer | no | `0` |  | Monotonic round counter so answers remain unique when the set cycles. |
| `question_started_at` | timestamp with time zone | yes |  |  | Server clock when the current question became active. |

### `users`

School accounts that register, log in with JWT, and hold a role of PLAYER, HOST, or ADMIN.

| Column | Type | Null | Default | Keys and rules | Description |
|---|---|---|---|---|---|
| `user_id` | integer | no | auto number | ; PK | Primary key for the account. |
| `school_id` | character varying(32) | no |  | ; UNIQUE (uq_users_school_id) | Unique school ID used at login; maps to `SCHOOL_ID_TAKEN` in constraint-map.js. |
| `full_name` | character varying(120) | no |  |  | Display name of the student or staff member. |
| `email` | character varying(160) | no |  | ; UNIQUE (uq_users_email) | Unique email; maps to `EMAIL_TAKEN` in constraint-map.js. |
| `role` | character varying(20) | no | `'player'` |  | Authorization role; API normalizes to PLAYER, HOST, or ADMIN. |
| `created_at` | timestamp with time zone | no | `now()` |  | When the account was registered. |
| `password_hash` | character varying(60) | yes |  |  | bcrypt hash of the login password; excluded from default Sequelize reads. |
