from __future__ import annotations

from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import Engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, create_engine
from starlette.websockets import WebSocketDisconnect

from app.config import DEFAULT_JWT_SECRET, Settings, get_settings
from app.db import get_session
from app.main import create_app
from app.models.circles import Circle
from app.models.users import User
from app.services.auth import hash_password, sign_jwt


def _memory_engine() -> Engine:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Circle.__table__.metadata.create_all(engine)  # type: ignore[attr-defined]
    return engine


def test_missing_jwt_secret_in_production_fails() -> None:
    with pytest.raises(ValidationError):
        Settings(env="production", jwt_secret=DEFAULT_JWT_SECRET)

    ok = Settings(env="production", jwt_secret="a-strong-unique-production-secret-key")
    assert ok.env == "production"


def test_websocket_bad_origin_is_rejected() -> None:
    engine = _memory_engine()

    def override_session() -> Generator[Session, None, None]:
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_session] = override_session
    client = TestClient(app)

    secret = get_settings().jwt_secret
    token = sign_jwt({"sub": "u1"}, secret, timedelta(hours=1))

    with pytest.raises(WebSocketDisconnect) as exc_info, client.websocket_connect(
        f"/circles/c1/ws?token={token}",
        headers={"origin": "https://evil.example.com"},
    ):
        pass
    assert exc_info.value.code == 4403


def test_non_admin_gets_403_on_admin_routes() -> None:
    engine = _memory_engine()

    def override_session() -> Generator[Session, None, None]:
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_session] = override_session
    client = TestClient(app)

    with Session(engine) as session:
        session.add(
            User(
                id="student1",
                email="s1@test.edu",
                display_name="Student",
                college="C",
                year_band="first_year",
                language="English",
                is_admin=False,
            )
        )
        session.commit()

    token = sign_jwt({"sub": "student1"}, get_settings().jwt_secret, timedelta(hours=1))
    client.cookies.set("st_circles_token", token)
    assert client.get("/admin/reports").status_code == 403
    assert client.post("/admin/matching/run").status_code == 403
    assert client.post("/admin/demo/reset").status_code == 403


def test_login_rate_limit_enforced() -> None:
    engine = _memory_engine()

    def override_session() -> Generator[Session, None, None]:
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_session] = override_session
    client = TestClient(app)

    with Session(engine) as session:
        session.add(
            User(
                id="u-rl",
                email="rl@test.edu",
                display_name="Rate",
                college="C",
                year_band="first_year",
                language="English",
                password_hash=hash_password("correctpassword123"),
                created_at=datetime.now(UTC),
            )
        )
        session.commit()

    statuses: list[int] = []
    for _ in range(35):
        resp = client.post(
            "/auth/login",
            json={"email": "rl@test.edu", "password": "wrongpassword"},
        )
        statuses.append(resp.status_code)
    assert 429 in statuses
