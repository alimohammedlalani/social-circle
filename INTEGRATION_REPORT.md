# Social Circles integration status

## Implemented in this pass

| Frontend action | API endpoint | Request | Result |
|---|---|---|---|
| Discover communities | `GET /communities` | cookie session | Live SQLite records, including server-derived `joined` state |
| Join or leave | `POST /communities/{id}/join`, `/leave` | cookie session | Persisted membership and React Query invalidation |
| Create community | `POST /communities` | name, description, tags | Persisted; creator is automatically made a member |
| Read or create thread | `GET/POST /communities/{id}/threads` | title, body, kind | Persisted; membership enforced |
| Read or create project | `GET/POST /communities/{id}/projects` | title, skills | Persisted; membership enforced |
| Read replies | `GET /threads/{id}/replies` | cookie session | Persisted; membership enforced |
| Register and log in | `POST /auth/register`, `/auth/login` | email, password, profile basics | SQLite user records, scrypt password hashes, HttpOnly cookie |
| Save onboarding profile | `PUT /profile` | profile fields | Persisted profile and matching eligibility update |
| Reply / acknowledge help | `POST /threads/{id}/replies`, `/replies/{id}/helped` | authenticated body | Persisted and ownership-enforced |
| Private thank-you notes | `POST /thanks`, `GET /me/notes`, `/me/notes/sent` | recipient derived access checks | Persisted recipient/sender-only note retrieval |
| Live Circle activities | `GET /circles/{id}/activities/current`, `POST /circles/{id}/activities`, `POST /activities/{id}/turn`, `POST /activities/{id}/skip` | cookie session | Turn-ordered rounds, private skip (never leaked in `turns`), WebSocket `activity_updated` invalidation |

## Manual test: live activity completion with private skip

1. Start the backend (`cd backend && .\run.ps1 run`) with `LLM_MOCK=1` and the frontend (`cd frontend && npm run dev`) with `VITE_DEMO_MODE=false`.
2. Sign in as three Circle members (`A`, `B`, `C`) in separate browser sessions; advance the Circle to facilitation level `<= 1` via Admin (`POST /admin/clock/advance`).
3. In Member `A`'s Circle Room, open **Activity** and click **Start a member round** (`POST /circles/{id}/activities`). Confirm `B` and `C` automatically receive `activity_updated` over WebSocket and see the new round.
4. On Member `A`'s turn, click **Skip privately** (`POST /activities/{id}/skip`). Verify in DevTools Network that `/circles/{id}/activities/current` returns `200` with no `skipped` field on any turn, and Members `B` and `C` see only that it is `B`'s turn.
5. Member `B` submits a response (`POST /activities/{id}/turn`), then Member `C` submits a response (selecting `B`'s turn if using the `paired` template).
6. Confirm the progress bar reaches quorum (`2 / 2`) and all sessions show `This round is complete. Thank you.`.

The real frontend transport is `frontend/src/api/client.ts`. It uses `VITE_API_BASE_URL`, sends
credentials, applies a 15 second timeout, supports cancellation, and normalises network/API errors.
`VITE_DEMO_MODE=true` is the only route to the pre-existing local demo fixtures.

## SQLite deployment

- Default database: `sqlite:///./data/social_circles.db`; production Render disk: `/var/data/social_circles.db`.
- Every SQLite connection enables `foreign_keys`, `journal_mode=WAL`, and a 5-second busy timeout.
- Alembic remains the migration mechanism. Normal startup invokes `alembic upgrade head` and does not
  recreate the database.
- The documented backup uses SQLite's `.backup` command, not a partial filesystem copy.
- One backend process is required because SQLite writes are serialised and WebSocket connections are
  held in process memory.

## Verification

- `frontend/npm run build`: passed after the integration changes.
- `frontend/npm run lint`: passed after the integration changes.
- Backend tests could not run in this environment: the Python launcher reports no installed interpreter.
- Browser multi-user verification was not run here and must not be inferred from the frontend build.

## Remaining work

The existing UI still contains prototype-only Circle-room activity, matching, moderation, blocking,
and WebSocket wiring. The chat REST endpoint exists but the live room UI needs final wiring to use it.
These are deliberate, visible limitations rather than claims of full production readiness. Password
login/registration is now backed by scrypt hashes and SQLite; existing magic-link endpoints remain
only as a development convenience and are not the normal frontend path.
