# AUDIT_REPORT.md — st. Circles (Read-Only Health Audit)

**Audit date:** 2026-12-20  
**Scope:** Read-only audit of `frontend/`, `backend/`, `qa/`, and root docs. No existing source files were modified, deleted, or reformatted. Temporary command logs are under `.audit/`.

---

## 1. Executive Summary

- **Overall status estimate:** **~62%** (frontend builds cleanly and is well-structured for demo mode; backend architecture, SQLModel schema, and import-linter rules are thoughtfully laid out, but critical logic bugs, contract mismatches, and a broken local Python environment block end-to-end live integration).
- **Can we demo this today?**  
  - **In local demo mode (`VITE_DEMO_MODE=true`):** Mostly yes — `tsc --noEmit`, `biome lint src`, and `vite build` all pass with 0 errors and 0 warnings, and the UI demo flows are wired.  
  - **Against the real FastAPI backend (`VITE_DEMO_MODE=false`):** **No.** Only communities, threads, projects, and replies are wired to live HTTP endpoints; Circles, chat/WebSockets, activities, matching, reports, blocks, and admin clock are still local-only in the frontend, and the backend currently has a critical inverted facilitation policy bug (`ALLOWED` keyed by week instead of `facilitation_level`), an unauthenticated-circle-membership bug on `/circles/{id}/help`, and a `resolve_report` mutation-before-validation bug. Additionally, the local Python 3.12 environment is missing `typing_extensions`, preventing `pytest`, `mypy`, `alembic`, and `uvicorn` from starting.
- **Top 5 blockers:**
  1. **Inverted AI facilitation policy (`backend/backend/app/services/facilitator.py:16-26, 97`):** `ALLOWED` is keyed by week (`0..5`) but indexed by `state.facilitation_level` (`0..3`). At level `3` (weeks 0–1) `welcome` and `schedule_activity` are suppressed; at level `0` (weeks 4–5) ALL AI actions are permitted. `test_facilitator.py:26-28` masks this by asserting `ALLOWED[0] != {"help_reply"}` and `ALLOWED[4] == {"help_reply"}`.
  2. **Broken local Python environment (no `backend/.venv`, missing `typing_extensions`):** `mypy`, `alembic upgrade head`, and `pytest` all fail immediately with `ModuleNotFoundError: No module named 'typing_extensions'`, so backend tests, migrations, and live server startup are `UNVERIFIED`.
  3. **Frontend ↔ Backend API integration gap & schema mismatches:** Circles, chat/WebSocket (`/circles/{id}/ws`), activities, matching, reports, blocks, and admin clock are **not** called from the frontend. In addition, `ProfileUpdateRequest` sends `yearBand` (camelCase) instead of `year_band` (snake_case), `initiator_style: ""` fails `matching.py`'s `_valid_group()` check (`"start" in styles and styles != {"start"}`), and `ProfileUpdateRequest.shared_fields` defaults to sharing `["college", "year_band", "language"]` instead of private-by-default.
  4. **Authorization & mutation-order bugs in backend routers:** `POST /circles/{circle_id}/help` (`routers/help.py:14-18`) never checks Circle membership before calling `facilitator.tick()`. `PATCH /admin/reports/{report_id}` (`routers/trust.py:64-73`) calls `resolve()` **before** validating `payload.status`, mutating the DB on invalid input.
  5. **12 Ruff lint errors & 11 stray `.db` files in `backend/`:** `ruff check backend` fails with 12 errors (11× `E501`, 1× `I001`), and `backend/` contains 12 SQLite files checked into the working tree (`stcircles.db`, `verify*.db`, `*-check.db`, etc.).

---

## 2. Environment & How to Run

- **Node / npm:** `node v24.11.1`, `npm 11.6.2`
- **Python interpreters present:** `Python 3.13.14` (Microsoft Store alias), `Python 3.14.3`, `Python 3.12` (`C:\Users\Ali\AppData\Local\Programs\Python\Python312\python.exe`). **No `backend/.venv` exists.**
- **Frontend root:** `frontend/` (`npm`, `package-lock.json`, Vite 8.4.4, React 18.3.1, TypeScript 7.1.2, Biome 1.9.4, Tailwind 3.4.19).
- **Backend root:** `backend/` with double-nested package dir `backend/backend/app/` (`pyproject.toml`, `hatchling`, `Makefile`, `alembic.ini`, `Dockerfile`, `render.yaml`, `DEPLOYMENT.md`).
- **Env files present:** `frontend/.env.example`, `backend/.env.example`, `backend/.env` (exists; contents not printed).
- **Spec docs present:** `BUILD_PACK.md`, `CLAUDE.md`, `INTEGRATION_REPORT.md`, `REPORT.md`, `UI_PROMPT.md`, `backend/MODEL_DECISIONS.md`, `backend/DEPLOYMENT.md`.

### Commands Executed & Results

| Command | Exit | Log | Summary |
|---|---:|---|---|
| `frontend$: npm run typecheck` | `0` | `.audit/fe-tsc.log` | PASS (0 errors) |
| `frontend$: npm run lint` (`biome lint src`) | `0` | `.audit/fe-lint.log` | PASS (56 files, 0 errors, 0 warnings) |
| `frontend$: npm run build` | `0` | `.audit/fe-build.log` | PASS (137 modules transformed) |
| `backend$: py312 -m ruff check backend` | `1` | `.audit/be-ruff.log` | FAIL (12 errors: 1 `I001`, 11 `E501`) |
| `backend$: py312 -m mypy` | `1` | `.audit/be-mypy.log` | FAIL (`ModuleNotFoundError: No module named 'typing_extensions'`) |
| `backend$: py312 -m importlinter.cli` | `0` | `.audit/be-importlinter.log` | PASS (exit 0; no violations emitted) |
| `backend$: py312 -m alembic upgrade head` (fresh `.audit/fresh-audit.db`) | `1` | `.audit/be-alembic.log` | FAIL (`typing_extensions` / SQLAlchemy import failure in broken Py312 env) |
| `backend$: py312 -m pytest` | `2` | `.audit/be-pytest.log` | FAIL during collection (`ModuleNotFoundError: No module named 'typing_extensions'`; note stale path `Desktop\ST Community\Backend\...` in traceback) |

> **Note:** Note the project uses **Biome** (`biome lint src`) rather than ESLint, and the frontend env toggle is **`VITE_DEMO_MODE`** (`true`/`false`), not `VITE_USE_MOCK`.

---

## 3. Feature Status Table

### Frontend Routes & Features

| Area / Route | Status | One-line evidence |
|---|---|---|
| `/` (`Landing.tsx`) | Done | Full product narrative, demo badge gated by `isDemoMode`. |
| `/login` (`Login.tsx`) | Partial | Calls `/auth/register` & `/auth/login` in live mode; demo sign-in gated by `isDemoMode`. |
| `/onboarding` (`Onboarding.tsx`) | Partial | 6-step flow + review works in demo; live `PUT /profile` sends `initiator_style: ''` and `goal: 'hobbies'`. |
| `/profile` (`Profile.tsx`) | Partial | Clean 2-col preview; sends camelCase `yearBand` in `shared_fields` to backend expecting `year_band`. |
| `/join` (`Join.tsx`) | Partial | Explicit join + draft intro (no auto-join/auto-post); intro post calls local `actions.addReply` instead of live API. |
| `/communities` (`Communities.tsx`) | Done | Search, category filter, create, join/leave wired to live API + demo mode. |
| `/communities/:id` (`Community.tsx`) | Partial | Threads & projects wired to live API; `New here?` intro and `I'm interested` / `Request project Circle` are local-only. |
| `/threads/:id` (`Thread.tsx`) | Done | Live replies, `helped`, and private `thanks` mutations wired. |
| `/circle/reveal` (`Reveal.tsx`) | Partial | Uses real `matchResult` & per-member `shared` in demo; does NOT call `GET /circles/forming`. |
| `/circle/:id` (`Room.tsx`) | Partial | Dynamic `:id`, turn order, offline draft safety, honest voice notice; no live HTTP/WebSocket integration. |
| `/circle/:id/continue` (`Continuation.tsx`) | Partial | Local lifecycle transitions work; does NOT call `POST /circles/{id}/continuation`. |
| `/circle/left` (`CircleLeft.tsx`) | Done | Respectful exit screen with return link. |
| `/notes` (`Notes.tsx`) | Done | Wired to `GET /me/notes` and `GET /me/notes/sent` in live mode; per-note mark-read in demo. |
| `/settings` (`Settings.tsx`) | Partial | Separate Circle vs AI memory toggles in demo; not persisted to backend. |
| `/admin` (`Admin.tsx`) | Partial | Preview/commit demo clock, matcher trigger, report queue in demo; not wired to `/admin/*` API. |
| `/demo`, `/styleguide` | Done | Gated behind `isDemoMode` in `App.tsx`. |
| `*` (`NotFound.tsx`) | Done | Clean fallback page. |

### Backend Routers & Features

| Router / Area | Status | One-line evidence |
|---|---|---|
| `/health`, `/ready` (`main.py`) | Done | Implemented; `/ready` runs `SELECT 1`. Runtime `UNVERIFIED`. |
| `/auth/*` (`routers/auth.py`) | Done | `register`, `login`, `logout`, `magic-link`, `verify` implemented with `scrypt` + HMAC JWT cookies. |
| `/me` (`routers/users.py`) | Done | Returns `user`, `profile`, `flags`. |
| `/onboard/extract`, `PUT /profile` (`routers/onboarding.py`) | Partial | Implemented; `ProfileUpdateRequest.shared_fields` defaults to non-empty list. |
| `/communities*`, `/threads*`, `/replies*`, `/thanks`, `/me/notes*`, `/projects*` | Done | Full CRUD & membership guards implemented. |
| `/circles/forming`, `/circles/me`, `/circles/{id}*`, `/admin/matching/run` | Done | Implemented with membership checks and member-safe serialization. |
| `/circles/{id}/messages`, WS `/circles/{id}/ws` (`routers/chat.py`) | Done | Implemented with JWT cookie/query auth, `after_id` backfill, and in-memory `hub`. |
| `/circles/{id}/activities/*`, `/activities/{id}/*` (`routers/activities.py`) | Done | Implemented; private `skipped` flag stored on `ActivityTurn`. |
| `/circles/{id}/help` (`routers/help.py`) | **Broken** | Missing Circle membership check before calling `facilitator.tick()`. |
| `/reports`, `/blocks*`, `/admin/reports*` (`routers/trust.py`) | **Broken** | `resolve_report` mutates DB before validating `status`; no response models on admin report endpoints. |
| Facilitator policy (`services/facilitator.py`) | **Broken** | `ALLOWED` dict keyed by week (`0..5`) instead of `facilitation_level` (`0..3`); `used_fallback=True` hardcoded. |
| Context builder (`services/context_builder.py`) | Partial | No private table imports (good), but passes raw SQLModel objects (`messages`, `activities`, `state`) that break `json.dumps` on live Gemini calls. |
| Matching (`services/matching.py`) | Partial | Pure & deterministic with college cap (3), but `_valid_group()` requires `"start"` in `initiator_style`, which the new UI no longer collects. |
| Clock (`services/clock.py`) | Done | Uses `clock_offset_seconds` per Circle. |
| LLM gateway (`llm/gateway.py`) | Done | Guarded single entry point, mock fallback, output safety filter. |

---

## 4. Demo Flow Results (Step 4)

| Step | Result | Evidence |
|---|---|---|
| 1. Sign in as new user | **UNVERIFIED (live)** / Demo implemented | Local Py312 env broken (`typing_extensions` missing) prevents starting FastAPI server. |
| 2. Onboarding (chips, profile review, share toggles) | **UNVERIFIED (live)** / Demo implemented | See `Onboarding.tsx` and `Profile.tsx`. |
| 3. Join communities, post in 'New here?' | **UNVERIFIED (live)** / Demo implemented | `Join.tsx` posts intro via local `actions.addReply` even in live mode. |
| 4. Forming Circle screen | **NOT IMPLEMENTED (live)** | `Reveal.tsx` does not call `GET /circles/forming`. |
| 5. Admin: run matching, brief generated | **NOT IMPLEMENTED (live)** | `Admin.tsx` runs local `src/services/matching.ts`, not `POST /admin/matching/run`. |
| 6. Circle chat (2 sessions), AI welcome | **NOT IMPLEMENTED (live)** | `Room.tsx` / `ChatView.tsx` have no HTTP or WebSocket client. |
| 7. Complete activity, private skip | **NOT IMPLEMENTED (live)** | `ActivityPanel.tsx` uses local store only. |
| 8. Admin: advance demo clock week 1 → 4 | **BROKEN (backend)** / Demo implemented | Backend `facilitator.py:97` indexes week-keyed `ALLOWED` by `facilitation_level`, inverting policy. |
| 9. Report, resolve, block, leave | **NOT IMPLEMENTED (live)** | `Room.tsx` & `Admin.tsx` use local store only. |

---

## 5. Issues List

| ID | Severity | Area | File:Line | What is wrong | Evidence / Smallest fix |
|---|---|---|---|---|---|
| I-01 | **Blocker** | AI Facilitator | `backend/backend/app/services/facilitator.py:16-26, 97` | `ALLOWED` is keyed by week `0..5` but indexed by `state.facilitation_level` (`0..3`), inverting allowed actions at levels 0 and 3. | Re-key `ALLOWED` by facilitation level (`3`: all, `2`: schedule/starter/week/help, `1`: starter/help, `0`: help only) and fix `test_facilitator.py:26-28`. |
| I-02 | **Blocker** | Environment | `Python312` user site-packages | `typing_extensions` missing; `mypy`, `alembic`, `pytest` all crash on import. | Create a fresh `backend/.venv` and run `pip install -e ".[dev]"`. |
| I-03 | **Blocker** | AuthZ | `backend/backend/app/routers/help.py:14-18` | `POST /circles/{circle_id}/help` accepts `_: CurrentUser` and never checks membership before triggering `tick()`. | Call `_member(session, circle_id, user.id)` (or equivalent) before `tick()`. |
| I-04 | **High** | Moderation | `backend/backend/app/routers/trust.py:64-73` | `resolve_report` calls `resolve()` **before** validating `payload.status in {"resolved", "dismissed"}`. | Validate `payload.status` before calling `resolve()`. |
| I-05 | **High** | Privacy / Contract | `backend/backend/app/schemas/onboarding.py:21` | `ProfileUpdateRequest.shared_fields` defaults to `["college", "year_band", "language"]` instead of `[]`. | Change default factory to `list`. |
| I-06 | **High** | Contract / Matching | `frontend/src/pages/Onboarding.tsx:129-135` & `backend/backend/app/services/matching.py:137-138` | Frontend sends `initiator_style: ""` and allows `goal: "hobbies"`; backend `_valid_group()` rejects any group without `"start"` and another style. | Either remove the `initiator_style` requirement from `matching.py` or add an optional UI field and align `goal` values. |
| I-07 | **High** | LLM Serialization | `backend/backend/app/services/context_builder.py:39-41` | Returns raw SQLModel objects (`Message`, `Activity`, `CircleState`), which will fail JSON serialization in live Gemini mode. | Serialize only safe primitive dicts (e.g., content, sender_type, title, status, week). |
| I-08 | **Medium** | Logging | `backend/backend/app/services/facilitator.py:123` | `used_fallback=True` is hardcoded on every posted `FacilitatorEvent`. | Return `used_fallback` metadata from `llm.gateway.generate()` and persist it accurately. |
| I-09 | **Medium** | Lint | `backend/backend/app/routers/auth.py`, `chat.py`, `services/auth.py`, `community_service.py` | 12 Ruff errors (`1 I001`, `11 E501`). | Run `ruff check --fix backend` and wrap long lines. |
| I-10 | **Medium** | Repo hygiene | `backend/*.db` | 12 SQLite DB files present in `backend/` root. | Delete scratch DBs and add `*.db` to `.gitignore`. |
| I-11 | **Medium** | Performance | `frontend/src/assets/reference/*.png` | 4 landing PNGs total ~5.28 MB (`landing-hero.png` alone is 2.06 MB). | Convert to compressed WebP/AVIF. |
| I-12 | **Low** | Geocoding | `frontend/src/components/ui/CollegePicker.tsx:74` | Client calls public Nominatim directly without backend proxy / identifying User-Agent. | Proxy via backend endpoint in production. |

---

## 6. Contract Mismatch Table

| Endpoint / Area | Frontend expects | Backend returns / expects | Recommended change |
|---|---|---|---|
| `PUT /profile` (`shared_fields`) | `['interests', 'yearBand', ...]` (camelCase from `frontend/src/api/types.ts`) | Expects `year_band` (snake_case); defaults to `['college', 'year_band', 'language']` | Map `yearBand` ↔ `year_band` in frontend API client; default backend to `[]`. |
| `PUT /profile` (`initiator_style`) | Sends `""` (removed from Onboarding) | Matching requires `"start"` + another style in `_valid_group()` | Backend: relax `_valid_group()` or make style optional. |
| `GET /circles/forming`, `POST /circles/{id}/leave`, `/optin`, `/continuation` | Local store only (`store.ts`) | Fully implemented in `backend/app/routers/circles.py` | Wire frontend queries/mutations to backend endpoints. |
| `GET/POST /circles/{id}/messages`, `WS /circles/{id}/ws` | Local store + `circleSim.ts` | Fully implemented in `backend/app/routers/chat.py` | Wire frontend `Room.tsx` / `ChatView.tsx` to REST + WebSocket client. |
| `GET/POST /circles/{id}/activities/*`, `/turn`, `/skip` | Local store only | Fully implemented in `backend/app/routers/activities.py` | Wire frontend `ActivityPanel.tsx`. |
| `POST /reports`, `/blocks`, `DELETE /blocks/{id}`, `/admin/reports*` | Local store only | Implemented in `backend/app/routers/trust.py` | Wire frontend + add Pydantic response models on backend. |
| `POST /admin/matching/run` | Local `src/services/matching.ts` | Implemented in `backend/app/routers/circles.py` | Wire frontend `Admin.tsx`. |
| Frontend env var | `VITE_DEMO_MODE` (not `VITE_USE_MOCK`) | N/A | Document `VITE_DEMO_MODE` consistently. |

---

## 7. Rule Violations (Project Rules 1–8)

- **Rule 1 (Deterministic matching & policy):** Matching is pure/deterministic (`services/matching.py`, `frontend/src/services/matching.ts`). **Violated in policy:** `facilitator.py:16-26, 97` inverts `ALLOWED` by indexing week-keyed dict with `facilitation_level`.
- **Rule 2 (Private data isolation):** **PASS (static check).** Zero references to `private`, `onboarding_messages`, `comfort_checks`, or `reports` in `facilitator.py`, `context_builder.py`, or `llm/*.py`. `import-linter` exited `0`.
- **Rule 3 (No scores/ranks/leaderboards/streaks):** **PASS (UI & API).** Matches for `score` are only internal matching weights (`matching.py:46`, `matching.ts:72`), comfort check bounds (`1..5` in `models/private.py:18`), and community tag recommendation sorting (`Communities.tsx:110`).
- **Rule 4 (AI labels & policy gate):** **PASS.** AI messages carry `sender_type='ai'` and render `<AiPill />` ("AI facilitator"). No direct LLM posting bypasses `facilitator.py`.
- **Rule 5 (Clock service):** **PASS for Circle week logic** (`clock.now(session, circle_id)`). Raw `datetime.now(UTC)` appears only in auth token expiry (`auth.py`), rate limiter (`rate_limit.py`), `utc_now()` model default (`common.py`), cohort creation (`circles.py:19`), and `left_at` timestamp (`circles.py:186`).
- **Rule 6 (Scripted fallbacks & `LLM_MOCK=1`):** **PASS** in `llm/gateway.py` (every task falls back cleanly).
- **Rule 7 (Optional skip/leave/voice):** **PASS.** Private `skipped` flag is never exposed in `ActivityPanel.tsx` or `circles.py`.
- **Rule 8 (Demo members labelled):** **PASS.** `is_demo` / `isDemo` renders `<DemoTag />` ("Demo member").
- **XSS / injection check:** Zero matches for `dangerouslySetInnerHTML`, `innerHTML`, or `eval(` in `frontend/src`.
- **CORS:** Restricted to `app_settings.cors_origins` (defaults to `["http://localhost:5173"]`), not wildcard `*`.

---

## 8. Database Findings

- **Tables defined:** `users`, `profiles`, `cohorts`, `cohort_entries`, `circles`, `memberships`, `circle_state`, `communities`, `community_members`, `threads`, `replies`, `thanks`, `project_posts`, `project_joins`, `messages`, `activities`, `activity_turns`, `facilitator_events`, `comfort_checks`, `onboarding_messages`, `reports` (all foreign keys indexed).
- **Constraints:** `CheckConstraint` on `cohorts.target_size (2..12)`, `circle_state.stage (1..5)`, `circle_state.facilitation_level (0..3)`, `comfort_checks.score (1..5)`; `UniqueConstraint` on `(circle_id, user_id)`, `(circle_id, sender_id, client_msg_id)`, `(activity_id, user_id)`, `(community_id, user_id)`.
- **Migrations:** Two Alembic revisions (`373142cc1b6a_initial_schema.py`, `8d4f92a10f2b_add_password_hash.py`). `upgrade head` execution was blocked by the broken local Python 3.12 env (`typing_extensions` missing).
- **SQLite-specific note:** `config.py:42-43` explicitly rejects non-SQLite URLs (`if not self.database_url.startswith("sqlite"): raise ValueError(...)`); `messages.id` and `facilitator_events.id` already use `BigInteger().with_variant(Integer, "sqlite")`.

---

## 9. Test Coverage Gaps

- **Backend tests present (6 files):** `test_auth.py`, `test_facilitator.py`, `test_health.py`, `test_llm.py`, `test_llm_safety.py`, `test_matching.py` — **not runnable** until `backend/.venv` is recreated.
- **Critical untested modules:**
  - `services/context_builder.py` (no end-to-end sentinel-string privacy leak test against real DB records)
  - `services/chat.py` & WebSocket `/circles/{id}/ws`
  - `services/activities.py` (turn order, quorum, private skip)
  - `services/circles.py` (forming, leave, opt-in, continuation)
  - `routers/trust.py` & `routers/help.py` (authorization & validation)
  - `routers/communities.py` (membership guards, thanks inbox isolation)
- **Frontend tests:** No automated unit or Playwright test script wired in `frontend/package.json`; `qa/*.py` scripts are legacy smoke tests from an earlier pass.

---

## 10. Fix Plan

### Do first (unblocks demo) — Est: **M**
1. Recreate `backend/.venv` with `pip install -e ".[dev]"` and verify `pytest`, `mypy`, `alembic upgrade head`. (**S**)
2. Fix `ALLOWED` dict in `services/facilitator.py` + `test_facilitator.py`, and fix `used_fallback` recording. (**S**)
3. Fix `routers/help.py` membership check and `routers/trust.py` validation order + response models. (**S**)
4. Default `ProfileUpdateRequest.shared_fields` to `[]` and align `yearBand`/`year_band` + `initiator_style` between frontend and backend. (**S**)

**Prompt to paste:**
> Fix items I-01 through I-06 from `AUDIT_REPORT.md`: re-key `ALLOWED` by facilitation level (0–3) in `backend/backend/app/services/facilitator.py` and update `test_facilitator.py`, record real `used_fallback`, add Circle membership check in `routers/help.py`, validate `status` before mutating in `routers/trust.py`, default `ProfileUpdateRequest.shared_fields` to `[]`, and align `year_band`/`initiator_style` between `frontend/src/pages/Onboarding.tsx`, `Profile.tsx`, and `backend/backend/app/services/matching.py`. Run `ruff`, `mypy`, `pytest`, and `alembic upgrade head` on a temp SQLite DB.

### Next (live multi-user integration) — Est: **L**
1. Serialize safe primitive dicts in `services/context_builder.py` so real Gemini calls succeed. (**S**)
2. Wire `Reveal.tsx`, `Room.tsx`/`ChatView.tsx` (+ WebSocket), `ActivityPanel.tsx`, `Continuation.tsx`, `Admin.tsx`, `Settings.tsx`, and `Join.tsx` intro posts to the existing backend endpoints. (**L**)
3. Add pytest coverage for `context_builder` (sentinel test), `chat`, `activities`, `trust`, `help`, and `communities`. (**M**)

**Prompt to paste:**
> Integrate the remaining frontend prototype flows (`Reveal.tsx`, `Room.tsx`, `ChatView.tsx`, `ActivityPanel.tsx`, `Continuation.tsx`, `Settings.tsx`, `Admin.tsx`, and `Join.tsx` intro posts) with the existing FastAPI REST and WebSocket endpoints while preserving `VITE_DEMO_MODE=true` demo mode. Fix `context_builder.py` to return JSON-serializable dicts only, and add pytest tests for sentinel privacy isolation, chat auth, activities, trust, and help authorization.

### Later (polish & performance) — Est: **S**
1. Fix the 12 Ruff lint errors in `backend/`. (**S**)
2. Remove the 12 stray `.db` files in `backend/` and ignore `*.db`. (**S**)
3. Convert the 4 landing PNGs (`~5.28 MB`) to WebP/AVIF. (**S**)
4. Proxy college geocoding (`CollegePicker.tsx`) through a backend endpoint. (**S**)

**Prompt to paste:**
> Run `ruff check --fix backend` and clean up the remaining E501 lines, remove scratch `backend/*.db` files (never touching any production path), compress `frontend/src/assets/reference/*.png` to WebP, and update `Landing.tsx` imports. Re-run `npm run build` and `ruff check backend`.

---

## 11. What Is Working Well

- **Frontend build & lint hygiene:** `tsc --noEmit`, `biome lint src` (56 files), and `vite build` all pass cleanly with 0 errors and 0 warnings.
- **Architectural separation:** `import-linter` contract enforces that `app.services.facilitator` and `app.llm` cannot import private repositories or models.
- **Privacy by default in frontend & clear AI labelling:** `<AiPill />` ("AI facilitator") and `<DemoTag />` ("Demo member") are applied consistently; private skips are never revealed in UI or API.
- **Auth primitives:** `scrypt` password hashing with constant-time compare, HMAC-SHA256 JWTs, HttpOnly cookies, and rate limiting are cleanly implemented in `services/auth.py`.
- **SQLite discipline:** Foreign keys, WAL mode, busy timeout, `BigInteger().with_variant(Integer, "sqlite")`, and Alembic migrations are properly configured.
- **No XSS / open CORS / engagement-metric anti-patterns:** Zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`, explicit CORS origin list, and zero streaks/leaderboards/popularity counters anywhere in the app.
