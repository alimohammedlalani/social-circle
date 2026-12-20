from __future__ import annotations

from collections.abc import Generator

from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, select

import app.models  # noqa: F401
from app.config import Settings, get_settings
from app.db import get_session
from app.main import create_app
from app.models import Circle, CohortEntry, User
from app.repositories.profiles import update_or_create
from app.seed.seeder import TOP_SIX_CHIPS, seed_database
from app.services import circles
from app.services.auth import register


def _memory_engine() -> Engine:
    from sqlmodel import create_engine

    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Circle.__table__.metadata.create_all(engine)  # type: ignore[attr-defined]
    return engine


def test_seed_is_deterministic() -> None:
    e1 = _memory_engine()
    e2 = _memory_engine()
    with Session(e1) as s1, Session(e2) as s2:
        c1 = seed_database(s1)
        c2 = seed_database(s2)
        assert c1 == c2
        assert c1["communities"] == 6
        assert c1["circles"] == 2
        ids1 = [u.id for u in s1.exec(select(User).order_by(User.id)).all()]
        ids2 = [u.id for u in s2.exec(select(User).order_by(User.id)).all()]
        assert ids1 == ids2


def test_forming_cohort_matches_new_judge_on_any_top_chip() -> None:
    for chip in TOP_SIX_CHIPS:
        engine = _memory_engine()
        with Session(engine) as session:
            seed_database(session)
            judge = register(
                session,
                "Judge",
                f"judge.{chip.replace(' ', '')}@iiit.ac.in",
                "password1234",
                "IIIT",
            )
            update_or_create(
                session,
                judge.id,
                {
                    "interests": [chip],
                    "adjacent_interests": [],
                    "goal": "friends",
                    "availability": ["Sat evening"],
                    "initiator_style": "",
                    "shared_fields": ["interests"],
                    "summary": None,
                    "year_band": "second_year",
                    "language": "English",
                },
            )
            forming = circles.forming_state(session, judge.id)
            assert forming["slots_joined"] == 4
            assert forming["target_size"] == 6

            formed = circles.run_matching(session)
            assert len(formed) == 1
            detail = circles.member_safe_circle(session, formed[0].id, judge.id)
            assert len(detail["members"]) == 4
            assert chip in detail["shared_interests"]


def test_demo_login_and_production_password_guard() -> None:
    prod_settings = Settings(env="production", jwt_secret="prod-secret-key-1234567890")
    assert prod_settings.demo_persona_password == ""

    engine = _memory_engine()
    with Session(engine) as session:
        seed_database(session)
        assert session.exec(select(CohortEntry).where(CohortEntry.status == "waiting")).all()

    def override_session() -> Generator[Session, None, None]:
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_session] = override_session
    client = TestClient(app)

    # Disabled by default when DEMO_PUBLIC=false
    get_settings.cache_clear()
    r_disabled = client.post("/auth/demo-login", json={"persona": "meera"})
    assert r_disabled.status_code == 403

    # Enabled when DEMO_PUBLIC=true (only meera, imran, sneha allowed)
    import os

    os.environ["DEMO_PUBLIC"] = "true"
    get_settings.cache_clear()
    try:
        r_ok = client.post("/auth/demo-login", json={"persona": "meera"})
        assert r_ok.status_code == 200
        r_bad = client.post("/auth/demo-login", json={"persona": "admin"})
        assert r_bad.status_code == 422
    finally:
        os.environ.pop("DEMO_PUBLIC", None)
        get_settings.cache_clear()
