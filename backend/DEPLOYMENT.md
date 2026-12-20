# Deployment

## Render (Single Service)

`render.yaml` / `Dockerfile` deploy one web service with one persistent disk and SQLite. FastAPI
serves the built `frontend/dist` SPA, REST API, and WebSockets from the same origin. It deliberately
runs **one Uvicorn worker (`--workers 1`)** because SQLite serialises writes and the WebSocket
`ConnectionHub` + APScheduler run in process memory.

## Environment Variables

| Variable | Secret | Description |
|---|---|---|
| `DATABASE_URL` | No | SQLite file URL (e.g. `sqlite:////var/data/social_circles.db` in production). |
| `ENV` | No | `dev` or `production`; `production` enforces `JWT_SECRET`, `Secure` cookies, and `SameSite=Lax`. |
| `JWT_SECRET` | **Yes** | HMAC-SHA256 signing key for session cookies (min 16 chars; startup fails in production if default/missing). |
| `CORS_ORIGINS` | No | Allowed CORS origins (JSON list or comma-separated). |
| `ALLOWED_ORIGINS` | No | Allowed WebSocket `Origin` headers (defaults to `CORS_ORIGINS` and same-origin `Host`). |
| `LLM_MOCK` | No | `1` uses deterministic scripted fallbacks; `0` calls Gemini. |
| `LLM_MODEL` | No | Gemini model identifier used when `LLM_MOCK=0`. |
| `LLM_TIMEOUT_SECONDS` | No | HTTP timeout in seconds for external LLM calls (default `6.0`). |
| `GEMINI_API_KEY` | **Yes** | Google Gemini API key (only used when `LLM_MOCK=0`; missing/failed calls fall back silently with warning log). |
| `ADMIN_EMAIL` | No | Optional bootstrap admin email created/updated on startup when paired with `ADMIN_PASSWORD`. |
| `ADMIN_PASSWORD` | **Yes** | Bootstrap admin password (never logged or returned). |
| `DEMO_ADMIN_ENABLED` | No | Enables `POST /admin/demo/reset` when `true` (default `false`). |
| `DEMO_RESEED_ON_BOOT` | No | Drops/recreates/reseeds DB on boot when `true` (default `false`). |
| `FRONTEND_DIST_DIR` | No | Optional path override for built `frontend/dist` static files. |
| `COLLEGE_EMAIL_DOMAINS` | No | Comma-separated college domains for verification checks. |
| `PORT` | No | Listening port for Uvicorn in the container (default `10000`). |

## Database support

SQLite is the default and only tested database for this deployment. PostgreSQL URLs are accepted by
`config.py` for future migrations, but PostgreSQL is currently **untested**.

## Backup and restore

Run SQLite's backup command against the mounted file, not a raw copy of only the main database while
it is live: `sqlite3 /var/data/social_circles.db ".backup '/var/data/social_circles-backup.db'"`.
To verify a backup, restore it to a different filename and run `sqlite3 restored.db "PRAGMA integrity_check"`.

## Security Checklist

- [x] **Fail-fast production secrets:** `Settings.validate_production_settings` rejects missing or default `JWT_SECRET` when `ENV=production` (verified by `test_missing_jwt_secret_in_production_fails`).
- [x] **Cookie flags:** `st_circles_token` sets `HttpOnly=True`, `SameSite=Lax`, and `Secure=True` when `ENV=production`.
- [x] **Admin bootstrap & route guards:** Startup creates/updates admin from `ADMIN_EMAIL` + `ADMIN_PASSWORD`; all `/admin/*` routes enforce `is_admin` (`403` otherwise, verified by test); `POST /admin/demo/reset` additionally requires `DEMO_ADMIN_ENABLED=true`.
- [x] **WebSocket hardening:** Checks `Origin` against `ALLOWED_ORIGINS`/same-origin `Host` (`4403` on bad origin, verified by test), authenticates via cookie/token (`4401`), supports `ping`/`pong` keepalive, enforces 2000-char size limit, and rate-limits messages.
- [x] **HTTP security headers & limits:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy` (`frame-ancestors 'none'`), 1 MiB body limit, `/auth/*` & message rate limiting (verified by login rate-limit test), and generic `500` error JSON.
- [x] **LLM safety:** Timeout configurable via `LLM_TIMEOUT_SECONDS` (default `6.0`), silent fallback + warning log on missing key or failure, zero prompt content in logs.
- [x] **Health & readiness:** Unauthenticated `GET /health` and `GET /ready` return minimal status JSON without leaking configuration.
- [x] **Privacy disclosure:** Visible `"Prototype with demo data"` notice and `/privacy` page describing stored data, simulated demo members, and reset policy.
