from __future__ import annotations

import json
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, create_engine

import app.models  # noqa: F401
from app.config import get_settings
from app.db import get_session
from app.main import create_app
from app.models.circles import Circle, CircleState, Cohort, Membership
from app.models.private import ComfortCheck, OnboardingMessage, Report
from app.models.users import Profile, User
from app.services.auth import sign_jwt
from app.services.context_builder import build_circle_context
from app.services.facilitator import ALLOWED, FALLBACKS, TRIGGERS, facilitation_level


def _memory_engine() -> Engine:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Circle.__table__.metadata.create_all(engine)  # type: ignore[attr-defined]
    return engine


def test_every_event_has_a_fallback() -> None:
    assert set(FALLBACKS) == {
        "circle_created",
        "activity_scheduled",
        "starter_due",
        "week_2_start",
        "activity_completed",
        "week_4_start",
        "help_requested",
    }


def test_health_can_slow_but_not_accelerate_withdrawal() -> None:
    healthy = CircleState(circle_id="circle", week=3, facilitation_level=3, health_flags={})
    unhealthy = CircleState(
        circle_id="circle", week=3, facilitation_level=3, health_flags={"stalled": True}
    )
    assert facilitation_level(healthy) == 1
    assert facilitation_level(unhealthy) == 3


def test_allowed_keyed_by_facilitation_level() -> None:
    assert set(ALLOWED) == {0, 1, 2, 3}
    assert "welcome" in ALLOWED[3]
    assert "schedule_activity" in ALLOWED[3]
    assert "welcome" not in ALLOWED[2]
    assert "introduce_activity" in ALLOWED[2]
    assert "nominate_starter" in ALLOWED[1]
    assert "schedule_activity" not in ALLOWED[1]
    assert ALLOWED[0] == frozenset({"help_reply"})


def test_context_builder_sentinel_privacy_and_json_serializable() -> None:
    engine = _memory_engine()
    sentinels = [
        "SENTINEL_ONBOARDING_SECRET",
        "SENTINEL_COMFORT_SECRET",
        "SENTINEL_REPORT_SECRET",
        "SENTINEL_UNSHARED_SUMMARY",
    ]
    with Session(engine) as session:
        user = User(
            id="u1",
            email="u1@test.edu",
            display_name="Riya Rao",
            college="Test College",
            year_band="second_year",
            language="English",
        )
        cohort = Cohort(id="coh1", start_at=datetime.now(UTC))
        circle = Circle(
            id="c1",
            cohort_id="coh1",
            name="Circle 1",
            language="English",
            start_at=datetime.now(UTC),
        )
        session.add_all([user, cohort, circle])
        session.flush()
        session.add(
            Profile(
                user_id="u1",
                interests=["film photography"],
                goal="friends",
                initiator_style="",
                shared_fields=["interests"],
                summary="SENTINEL_UNSHARED_SUMMARY",
            )
        )
        session.add(Membership(circle_id="c1", user_id="u1", consent_fields=["interests"]))
        session.add(CircleState(circle_id="c1", stage=1, week=0, facilitation_level=3))
        session.add(
            OnboardingMessage(user_id="u1", role="user", content="SENTINEL_ONBOARDING_SECRET")
        )
        session.add(ComfortCheck(user_id="u1", circle_id="c1", week=0, score=2))
        session.add(
            Report(
                reporter_id="u1",
                circle_id="c1",
                category="other",
                note="SENTINEL_REPORT_SECRET",
            )
        )
        session.commit()

        for event in TRIGGERS:
            ctx = build_circle_context(session, "c1", event)
            serialized = json.dumps(ctx)
            for s in sentinels:
                assert s not in serialized, f"Leaked {s} in event {event}"


def test_help_and_admin_report_authorization_and_validation() -> None:
    engine = _memory_engine()

    def override_session() -> Generator[Session, None, None]:
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_session] = override_session
    client = TestClient(app)

    with Session(engine) as session:
        outsider = User(
            id="out",
            email="out@test.edu",
            display_name="Outsider",
            college="C",
            year_band="first_year",
            language="English",
        )
        admin = User(
            id="adm",
            email="adm@test.edu",
            display_name="Admin",
            college="C",
            year_band="staff",
            language="English",
            is_admin=True,
        )
        cohort = Cohort(id="coh", start_at=datetime.now(UTC))
        circle = Circle(
            id="cir",
            cohort_id="coh",
            name="Circle A",
            language="English",
            start_at=datetime.now(UTC),
        )
        rep = Report(id="rep1", reporter_id="out", circle_id="cir", category="spam", note="test")
        session.add_all([outsider, admin, cohort, circle, rep])
        session.add(CircleState(circle_id="cir", stage=1, week=0, facilitation_level=3))
        session.commit()

    secret = get_settings().jwt_secret
    outsider_token = sign_jwt({"sub": "out"}, secret, timedelta(hours=1))
    admin_token = sign_jwt({"sub": "adm"}, secret, timedelta(hours=1))

    # Non-member cannot trigger help on Circle
    r_help = client.post(
        "/circles/cir/help",
        json={"text": "help me"},
        cookies={"st_circles_token": outsider_token},
    )
    assert r_help.status_code == 403

    # Non-admin gets 403 on admin report list
    r_list = client.get("/admin/reports", cookies={"st_circles_token": outsider_token})
    assert r_list.status_code == 403

    # Invalid status returns 422 and does NOT mutate DB
    r_bad = client.patch(
        "/admin/reports/rep1",
        json={"status": "bogus"},
        cookies={"st_circles_token": admin_token},
    )
    assert r_bad.status_code == 422
    with Session(engine) as session:
        saved = session.get(Report, "rep1")
        assert saved is not None
        assert saved.status == "open"


def test_live_activity_lifecycle_and_private_skip_never_leaked() -> None:
    engine = _memory_engine()

    def override_session() -> Generator[Session, None, None]:
        with Session(engine) as session:
            yield session

    app = create_app()
    app.dependency_overrides[get_session] = override_session
    client = TestClient(app)

    with Session(engine) as session:
        u1 = User(
            id="u1",
            email="u1@test.edu",
            display_name="Ananya Rao",
            college="C",
            year_band="second_year",
            language="English",
        )
        u2 = User(
            id="u2",
            email="u2@test.edu",
            display_name="Rahul Verma",
            college="C",
            year_band="second_year",
            language="English",
        )
        u3 = User(
            id="u3",
            email="u3@test.edu",
            display_name="Meera Nair",
            college="C",
            year_band="second_year",
            language="English",
        )
        cohort = Cohort(id="coh-act", start_at=datetime.now(UTC))
        circle = Circle(
            id="cir-act",
            cohort_id="coh-act",
            name="Circle Act",
            language="English",
            start_at=datetime.now(UTC),
        )
        session.add_all([u1, u2, u3, cohort, circle])
        session.flush()
        session.add_all(
            [
                Membership(circle_id="cir-act", user_id="u1"),
                Membership(circle_id="cir-act", user_id="u2"),
                Membership(circle_id="cir-act", user_id="u3"),
                CircleState(circle_id="cir-act", stage=3, week=3, facilitation_level=1),
            ]
        )
        session.commit()

    secret = get_settings().jwt_secret
    t1 = sign_jwt({"sub": "u1"}, secret, timedelta(hours=1))
    t2 = sign_jwt({"sub": "u2"}, secret, timedelta(hours=1))
    t3 = sign_jwt({"sub": "u3"}, secret, timedelta(hours=1))

    # Empty state: can_create_member_led is true at level 1
    r_cur = client.get("/circles/cir-act/activities/current", cookies={"st_circles_token": t1})
    assert r_cur.status_code == 200
    assert r_cur.json() == {"activity": None, "can_create_member_led": True}

    # Member u1 creates a paired activity
    r_create = client.post(
        "/circles/cir-act/activities",
        json={"type": "paired", "title": "Paired", "prompt": "Ask a follow-up"},
        cookies={"st_circles_token": t1},
    )
    assert r_create.status_code == 200
    act = r_create.json()
    act_id = act["id"]

    # u1 skips privately (204, no skipped field leaked to anyone)
    r_skip = client.post(f"/activities/{act_id}/skip", cookies={"st_circles_token": t1})
    assert r_skip.status_code == 204

    r_cur_u2 = client.get(
        "/circles/cir-act/activities/current", cookies={"st_circles_token": t2}
    )
    body_u2 = r_cur_u2.json()
    assert "skipped" not in json.dumps(body_u2["activity"]["turns"])

    # u2 responds (paired requires reply_to_turn_id)
    first_turn_id = body_u2["activity"]["turns"][0]["id"]
    r_turn2 = client.post(
        f"/activities/{act_id}/turn",
        json={"response": "Working on a film roll", "reply_to_turn_id": first_turn_id},
        cookies={"st_circles_token": t2},
    )
    assert r_turn2.status_code == 200
    assert r_turn2.json()["status"] == "active"

    # u3 responds and completes quorum (ceil(3/2) == 2)
    turn2_id = r_turn2.json()["turns"][1]["id"]
    r_turn3 = client.post(
        f"/activities/{act_id}/turn",
        json={"response": "Nice! What ISO?", "reply_to_turn_id": turn2_id},
        cookies={"st_circles_token": t3},
    )
    assert r_turn3.status_code == 200
    assert r_turn3.json()["status"] == "completed"
    assert "skipped" not in json.dumps(r_turn3.json()["turns"])
