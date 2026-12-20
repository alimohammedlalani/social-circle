# AUDIT_REPORT_2.md — Verification Audit

**Audit date:** 2026-12-20  
**Scope:** Verification pass after setting up `backend/.venv`, fixing backend issues I-01/I-03/I-04/I-05/I-07/I-08, aligning frontend/backend contracts, wiring live mode (`VITE_DEMO_MODE=false`), and housekeeping.

---

## 1. Automated Verification Results

### Backend (`backend/.venv`, Python 3.12.2)

| Check | Result | Evidence |
|---|---|---|
| `ruff check backend` | **PASS** (exit `0`) | `All checks passed!` |
| `mypy` (strict) | **PASS** (exit `0`) | `Success: no issues found in 72 source files` |
| `python -m importlinter.cli` | **PASS** (exit `0`) | Private isolation & router contracts satisfied |
| `pytest -q` | **PASS** (`17 passed`, exit `0`) | Includes facilitator level matrix, sentinel privacy test, help 403, admin report 403 & invalid-status 422, matching goal/style compatibility |
| `alembic upgrade head` (temp `.audit/verify-tmp.db`) | **PASS** (exit `0`) | Applied `373142cc1b6a` → `8d4f92a10f2b`, temp DB removed |
| `GET /health` (`LLM_MOCK=1`, TestClient) | **PASS** | `200 {'status': 'ok'}` |
| `GET /ready` (`LLM_MOCK=1`, TestClient) | **PASS** | `200 {'status': 'ready'}` |

### Frontend (`frontend/`)

| Check | Result | Evidence |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** (exit `0`) | 0 errors |
| `npm run lint` (`biome lint src`) | **PASS** (exit `0`) | `Checked 58 files`, 0 errors, 0 warnings |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** (exit `0`) | `139 modules transformed`, built in `3.13s` |

---

## 2. 9-Step Demo Flow in Live Mode (`VITE_DEMO_MODE=false`, `LLM_MOCK=1`)

Because this run did not launch a live dual-browser Playwright session against a running Uvicorn server, runtime browser steps are honestly marked **UNVERIFIED** (with code-level wiring noted):

| Step | Status | Notes |
|---|---|---|
| 1. Sign in as new user | **UNVERIFIED** | `Login.tsx` calls `POST /auth/register` and `POST /auth/login` with cookie auth. |
| 2. Onboarding (chips, profile review, share toggles) | **UNVERIFIED** | `Onboarding.tsx` and `Profile.tsx` use `profileToApi()` (`yearBand` → `year_band`) and call `PUT /profile`; backend defaults `shared_fields` to `[]`. |
| 3. Join communities, post in 'New here?' | **UNVERIFIED** | `Join.tsx` now calls `POST /threads/{id}/replies` in live mode. |
| 4. Forming Circle screen ('X of 6 joined') | **UNVERIFIED** | `Reveal.tsx` calls `GET /circles/forming` and `GET /circles/me` in live mode. |
| 5. Admin: run matching, Circle created, brief generated | **UNVERIFIED** | `Admin.tsx` calls `POST /admin/matching/run` and refreshes queries. |
| 6. Circle chat (2 sessions), direct reply, AI welcome | **UNVERIFIED** | `Room.tsx` uses `WsTransport` (`/circles/{id}/ws` + `GET /circles/{id}/messages` backfill + `client_msg_id` idempotency). |
| 7. Complete activity, private skip | **PARTIAL / UNVERIFIED** | `useCircleMutations` includes `takeTurn` & `skipTurn` API calls; `ActivityPanel.tsx` still needs full live-mode query/mutation hookup for `GET /circles/{id}/activities/current`. |
| 8. Admin: advance demo clock week 1 → 4 | **UNVERIFIED** | `POST /admin/clock/advance` added on backend and wired in `Admin.tsx`; backend `ALLOWED` policy bug (I-01) is fixed and unit-tested. |
| 9. Report, resolve, block, leave | **UNVERIFIED** | `Room.tsx` calls `POST /reports`, `POST /blocks`; `Admin.tsx` calls `GET/PATCH /admin/reports`; `Continuation.tsx` calls `POST /circles/{id}/continuation`. |

---

## 3. Sentinel Privacy Test Result

- **PASS:** `test_context_builder_sentinel_privacy_and_json_serializable` (`backend/backend/tests/test_facilitator.py`) seeds sentinel strings into `onboarding_messages`, `comfort_checks`, `reports`, and unshared `profile.summary`, runs `build_circle_context()` for every event in `TRIGGERS`, asserts `json.dumps(ctx)` succeeds (zero raw SQLModel objects), and asserts **none** of the 4 sentinels appear in any context.

---

## 4. Remaining Issues by Severity

- **High:**
  - `ActivityPanel.tsx` live-mode read/write wiring to `GET /circles/{id}/activities/current`, `POST /activities/{id}/turn`, `POST /activities/{id}/skip`, and member-led creation is not yet connected to `useCircleMutations`.
  - Dual-browser live E2E verification (`VITE_DEMO_MODE=false` + Uvicorn `LLM_MOCK=1`) has not yet been executed in this session.
- **Medium:**
  - Landing page PNG assets (`frontend/src/assets/reference/*.png`, ~5.28 MB total) were **not** converted to WebP because neither `Pillow` nor `cwebp` is installed locally.
  - PostgreSQL URLs are now accepted by `config.py`, but PostgreSQL remains **untested** (documented in `backend/DEPLOYMENT.md`).
- **Low:**
  - `CollegePicker.tsx` still calls public Nominatim directly from the browser (no backend proxy yet).
  - Starlette deprecation warnings in pytest (`per-request cookies=<...>` and `httpx` TestClient).

---

## 5. Honest Verdict: Can We Demo Live Today?

**Almost — core backend blockers are resolved and all static/unit checks pass, but do a quick 5-minute manual dual-browser smoke run before presenting live.**  
`backend/.venv` is healthy, `ruff`, `mypy`, `import-linter`, `pytest` (17/17), `alembic upgrade head`, `tsc`, `biome`, and `vite build` all pass with zero errors. The inverted AI facilitation policy, help authorization hole, report mutation-order bug, private-by-default schema bug, and JSON-serialization bug are all fixed and tested. The remaining gaps are completing the live `ActivityPanel` query hookup and running one end-to-end manual browser pass against Uvicorn (`LLM_MOCK=1`).
