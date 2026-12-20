from __future__ import annotations

import json
import logging
import os
import subprocess
import sys
import time
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, select
from starlette.responses import Response

import app.models as _models  # noqa: F401
from app.config import Settings, get_settings
from app.db import engine
from app.models.users import User
from app.routers.activities import router as activities_router
from app.routers.auth import router as auth_router
from app.routers.chat import router as chat_router
from app.routers.circles import admin_router
from app.routers.circles import router as circles_router
from app.routers.communities import router as communities_router
from app.routers.help import router as help_router
from app.routers.onboarding import router as onboarding_router
from app.routers.trust import admin_router as trust_admin_router
from app.routers.trust import router as trust_router
from app.routers.users import router as users_router
from app.seed.seeder import seed_database
from app.services.auth import hash_password

logger = logging.getLogger("stcircles")

API_PREFIXES = (
    "auth",
    "circles",
    "communities",
    "threads",
    "replies",
    "thanks",
    "projects",
    "activities",
    "admin",
    "me",
    "onboard",
    "profile",
    "reports",
    "blocks",
    "health",
    "ready",
    "docs",
    "openapi.json",
    "redoc",
)


def configure_logging() -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(message)s"))
    logger.handlers = [handler]
    logger.setLevel(logging.INFO)
    logger.propagate = False


def _resolve_frontend_dist(settings: Settings) -> Path | None:
    candidates: list[Path] = []
    if settings.frontend_dist_dir:
        candidates.append(Path(settings.frontend_dist_dir))
    candidates.append(Path("/app/frontend/dist"))
    # Repo root when running from source: backend/backend/app/main.py -> parents[3]
    candidates.append(Path(__file__).resolve().parents[3] / "frontend" / "dist")
    for candidate in candidates:
        if candidate.is_dir() and (candidate / "index.html").is_file():
            return candidate.resolve()
    return None


def _run_migrations_if_configured(settings: Settings) -> None:
    """Run alembic upgrade head on boot when alembic.ini is present."""
    for base in (
        Path.cwd(),
        Path(__file__).resolve().parents[2],
        Path(__file__).resolve().parents[3],
    ):
        ini = base / "alembic.ini"
        if ini.is_file():
            env = dict(os.environ)
            env["DATABASE_URL"] = settings.resolved_database_url
            backend_pkg_dir = str(base / "backend")
            existing_pp = env.get("PYTHONPATH", "")
            env["PYTHONPATH"] = (
                f"{backend_pkg_dir}{os.pathsep}{existing_pp}" if existing_pp else backend_pkg_dir
            )
            subprocess.run(
                [sys.executable, "-m", "alembic", "-c", str(ini), "upgrade", "head"],
                cwd=str(base),
                env=env,
                check=False,
            )
            return


def _boot_admin(settings: Settings) -> None:
    if not settings.admin_email or not settings.admin_password:
        return
    normalized = settings.admin_email.strip().lower()
    with Session(engine) as session:
        existing = session.exec(select(User).where(User.email == normalized)).first()
        if existing is None:
            session.add(
                User(
                    email=normalized,
                    display_name="Admin",
                    college="st. Circles",
                    year_band="staff",
                    language="English",
                    password_hash=hash_password(settings.admin_password),
                    verified=True,
                    is_demo=False,
                    is_admin=True,
                )
            )
        else:
            existing.is_admin = True
            existing.password_hash = hash_password(settings.admin_password)
            session.add(existing)
        session.commit()
    logger.info(json.dumps({"event": "boot_admin", "configured": True}))


def _boot_seed(settings: Settings) -> None:
    with Session(engine) as session:
        if settings.demo_reseed_on_boot:
            User.__table__.metadata.drop_all(engine)  # type: ignore[attr-defined]
            User.__table__.metadata.create_all(engine)  # type: ignore[attr-defined]
            seed_database(session)
            logger.info(json.dumps({"event": "boot_reseed", "status": "complete"}))
            return
        has_users = session.exec(select(User)).first() is not None
        if not has_users:
            seed_database(session)
            logger.info(json.dumps({"event": "boot_seed", "status": "seeded_empty_db"}))


class ImmutableStaticFiles(StaticFiles):
    """Serve hashed Vite build assets with long-lived immutable cache headers."""

    async def get_response(self, path: str, scope: object) -> Response:
        response = await super().get_response(path, scope)  # type: ignore[arg-type]
        if response.status_code == 200:
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    settings = get_settings()
    # Single worker is required because the WebSocket ConnectionHub and APScheduler are in-memory.
    logger.info(
        json.dumps(
            {
                "event": "startup",
                "workers": 1,
                "env": settings.env,
                "llm_mock": settings.llm_mock,
            }
        )
    )
    _run_migrations_if_configured(settings)
    _boot_seed(settings)
    _boot_admin(settings)
    scheduler = BackgroundScheduler()
    scheduler.start()
    try:
        yield
    finally:
        scheduler.shutdown(wait=False)


def create_app(settings: Settings | None = None) -> FastAPI:
    app_settings = settings or get_settings()
    app = FastAPI(title="st. Circles API", version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(auth_router)
    app.include_router(activities_router)
    app.include_router(chat_router)
    app.include_router(communities_router)
    app.include_router(circles_router)
    app.include_router(admin_router)
    app.include_router(onboarding_router)
    app.include_router(help_router)
    app.include_router(users_router)
    app.include_router(trust_router)
    app.include_router(trust_admin_router)

    @app.middleware("http")
    async def add_request_id(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        request_id = request.headers.get("X-Request-ID", str(uuid4()))
        content_length = request.headers.get("content-length")
        if content_length is not None and int(content_length) > 1_048_576:
            return JSONResponse(
                status_code=413,
                content={
                    "error": {"code": "payload_too_large", "message": "Request exceeds 1 MiB."}
                },
            )
        started_at = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data: https:; "
            "font-src 'self' data:; "
            "connect-src 'self' ws: wss: https://nominatim.openstreetmap.org; "
            "frame-ancestors 'none'"
        )
        duration_ms = round((time.perf_counter() - started_at) * 1000, 2)
        logger.info(
            json.dumps(
                {
                    "request_id": request_id,
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": response.status_code,
                    "duration_ms": duration_ms,
                }
            )
        )
        if duration_ms >= 500:
            logger.warning(
                json.dumps(
                    {
                        "event": "slow_request",
                        "request_id": request_id,
                        "path": request.url.path,
                        "duration_ms": duration_ms,
                    }
                )
            )
        return response

    @app.exception_handler(Exception)
    async def unhandled_exception(_request: Request, _exc: Exception) -> JSONResponse:
        logger.exception("unhandled_exception")
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "internal_error",
                    "message": "An unexpected error occurred.",
                }
            },
        )

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/ready")
    async def ready() -> dict[str, str]:
        with Session(engine) as session:
            session.connection().exec_driver_sql("SELECT 1")
        return {"status": "ready"}

    dist_dir = _resolve_frontend_dist(app_settings)
    if dist_dir is not None:
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", ImmutableStaticFiles(directory=str(assets_dir)), name="assets")

        index_file = dist_dir / "index.html"

        @app.get("/{full_path:path}", include_in_schema=False)
        async def spa_fallback(full_path: str) -> FileResponse:
            first_segment = full_path.lstrip("/").split("/", 1)[0]
            if first_segment in API_PREFIXES:
                raise HTTPException(status_code=404, detail="Not found")
            if full_path:
                candidate = (dist_dir / full_path.lstrip("/")).resolve()
                if candidate.is_file() and candidate.is_relative_to(dist_dir):
                    return FileResponse(
                        candidate,
                        headers={"Cache-Control": "public, max-age=3600"},
                    )
            return FileResponse(
                index_file,
                headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
            )

    return app


app = create_app()
