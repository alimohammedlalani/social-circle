from __future__ import annotations

from datetime import UTC, datetime
from typing import Any, cast

from fastapi import HTTPException, status
from sqlmodel import Session, select

from app.llm.gateway import generate
from app.models.circles import Circle, CircleState, Cohort, CohortEntry, Membership
from app.models.interactions import FacilitatorEvent, Message
from app.models.users import Profile, User
from app.services.matching import Candidate, build_groups, explanation


def enqueue_forming(session: Session, user_id: str) -> None:
    cohort = session.exec(select(Cohort).where(Cohort.status == "forming")).first()
    if cohort is None:
        cohort = Cohort(start_at=datetime.now(UTC), status="forming")
        session.add(cohort)
        session.flush()
    if session.get(CohortEntry, (cohort.id, user_id)) is None:
        session.add(CohortEntry(cohort_id=cohort.id, user_id=user_id, status="waiting"))
        session.commit()


def forming_state(session: Session, user_id: str) -> dict[str, Any]:
    entry = session.exec(
        select(CohortEntry).where(CohortEntry.user_id == user_id, CohortEntry.status == "waiting")
    ).first()
    if entry is None:
        raise HTTPException(status_code=404, detail="No forming cohort entry")
    cohort = session.get(Cohort, entry.cohort_id)
    if cohort is None:
        raise HTTPException(status_code=404, detail="Cohort not found")
    entries = session.exec(
        select(CohortEntry).where(
            CohortEntry.cohort_id == cohort.id, CohortEntry.status == "waiting"
        )
    ).all()
    return {
        "status": "forming",
        "slots_joined": len(entries),
        "target_size": cohort.target_size,
        "start_at": cohort.start_at,
        "members": [
            _shared(session, item.user_id, _profile(session, item.user_id).shared_fields)
            for item in entries
        ],
    }


def run_matching(session: Session) -> list[Circle]:
    entries = session.exec(select(CohortEntry).where(CohortEntry.status == "waiting")).all()
    by_cohort: dict[str, list[CohortEntry]] = {}
    for entry in entries:
        by_cohort.setdefault(entry.cohort_id, []).append(entry)
    circles: list[Circle] = []
    for cohort_id, cohort_entries in by_cohort.items():
        cohort = session.get(Cohort, cohort_id)
        if cohort is None:
            continue
        candidates = [_candidate(session, entry.user_id) for entry in cohort_entries]
        result = build_groups(candidates, target=cohort.target_size, seed=404)
        for group in result.groups:
            details = explanation(group)
            brief = generate("R2", {"shared_interests": details["shared_interests"]})["text"]
            circle = Circle(
                cohort_id=cohort.id,
                name=f"Circle {len(circles) + 1}",
                language=group.members[0].language,
                shared_interests=list(cast(list[str], details["shared_interests"])),
                match_explanation=details,
                brief_text=str(brief),
                status="active",
                start_at=cohort.start_at,
            )
            session.add(circle)
            session.flush()
            for candidate in group.members:
                profile = _profile(session, candidate.user_id)
                session.add(
                    Membership(
                        circle_id=circle.id,
                        user_id=candidate.user_id,
                        consent_fields=profile.shared_fields,
                    )
                )
                matched_entry = session.get(CohortEntry, (cohort.id, candidate.user_id))
                if matched_entry:
                    matched_entry.status = "assigned"
                    session.add(matched_entry)
            session.add(CircleState(circle_id=circle.id, stage=1, week=0, facilitation_level=3))
            session.add(
                FacilitatorEvent(
                    circle_id=circle.id,
                    event_type="circle_created",
                    permitted_action="welcome",
                    generated_text=str(brief),
                    used_fallback=True,
                    status="posted",
                )
            )
            session.add(
                Message(
                    circle_id=circle.id,
                    sender_type="ai",
                    content=f"Welcome to {circle.name}. {brief}",
                )
            )
            circles.append(circle)
    session.commit()
    return circles


def member_safe_circle(session: Session, circle_id: str, user_id: str) -> dict[str, Any]:
    if (
        session.exec(
            select(Membership).where(
                Membership.circle_id == circle_id,
                Membership.user_id == user_id,
                Membership.status == "active",
            )
        ).first()
        is None
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Circle membership required"
        )
    circle = session.get(Circle, circle_id)
    if circle is None:
        raise HTTPException(status_code=404, detail="Circle not found")
    memberships = session.exec(
        select(Membership).where(Membership.circle_id == circle_id, Membership.status == "active")
    ).all()
    state = session.get(CircleState, circle_id)
    return {
        "id": circle.id,
        "cohort_id": circle.cohort_id,
        "name": circle.name,
        "language": circle.language,
        "shared_interests": circle.shared_interests,
        "brief_text": circle.brief_text,
        "status": circle.status,
        "start_at": circle.start_at,
        "week": state.week if state else 0,
        "stage": state.stage if state else 1,
        "facilitation_level": state.facilitation_level if state else 3,
        "members": [
            _shared(session, member.user_id, member.consent_fields) for member in memberships
        ],
    }


def my_circles(session: Session, user_id: str) -> list[dict[str, Any]]:
    memberships = session.exec(
        select(Membership).where(Membership.user_id == user_id, Membership.status == "active")
    ).all()
    return [
        member_safe_circle(session, membership.circle_id, user_id) for membership in memberships
    ]


def admin_circle(session: Session, circle_id: str) -> dict[str, Any]:
    circle = session.get(Circle, circle_id)
    if circle is None:
        raise HTTPException(status_code=404, detail="Circle not found")
    memberships = session.exec(
        select(Membership).where(Membership.circle_id == circle_id, Membership.status == "active")
    ).all()
    state = session.get(CircleState, circle_id)
    return {
        "id": circle.id,
        "cohort_id": circle.cohort_id,
        "name": circle.name,
        "language": circle.language,
        "shared_interests": circle.shared_interests,
        "brief_text": circle.brief_text,
        "status": circle.status,
        "start_at": circle.start_at,
        "week": state.week if state else 0,
        "stage": state.stage if state else 1,
        "facilitation_level": state.facilitation_level if state else 3,
        "members": [
            _shared(session, member.user_id, member.consent_fields) for member in memberships
        ],
    }


def leave(session: Session, circle_id: str, user_id: str) -> None:
    membership = session.exec(
        select(Membership).where(
            Membership.circle_id == circle_id,
            Membership.user_id == user_id,
            Membership.status == "active",
        )
    ).first()
    if membership is None:
        raise HTTPException(status_code=404, detail="Active membership not found")
    membership.status = "left"
    membership.left_at = datetime.now(UTC)
    session.add(membership)
    session.commit()


def set_opt_in(session: Session, circle_id: str, user_id: str, voice: bool) -> None:
    membership = _membership(session, circle_id, user_id)
    membership.opt_ins = {"voice": voice}
    session.add(membership)
    session.commit()


def continuation(session: Session, circle_id: str, user_id: str, continue_circle: bool) -> None:
    _membership(session, circle_id, user_id)
    if not continue_circle:
        leave(session, circle_id, user_id)


def _membership(session: Session, circle_id: str, user_id: str) -> Membership:
    membership = session.exec(
        select(Membership).where(
            Membership.circle_id == circle_id,
            Membership.user_id == user_id,
            Membership.status == "active",
        )
    ).first()
    if membership is None:
        raise HTTPException(status_code=403, detail="Circle membership required")
    return membership


def _profile(session: Session, user_id: str) -> Profile:
    profile = session.get(Profile, user_id)
    if profile is None:
        raise HTTPException(status_code=422, detail="Profile required")
    return profile


def _candidate(session: Session, user_id: str) -> Candidate:
    profile = _profile(session, user_id)
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return Candidate(
        user_id=user.id,
        college=user.college,
        year_band=user.year_band,
        language=user.language,
        goal=profile.goal,
        availability=frozenset(profile.availability),
        interests=frozenset(profile.interests),
        adjacent_interests=frozenset(profile.adjacent_interests),
        initiator_style=profile.initiator_style,
    )


def _shared(session: Session, user_id: str, fields: list[str]) -> dict[str, Any]:
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    profile = _profile(session, user_id)
    allowed = {
        "college": user.college,
        "year_band": user.year_band,
        "language": user.language,
        "interests": profile.interests,
        "adjacent_interests": profile.adjacent_interests,
        "goal": profile.goal,
        "availability": profile.availability,
        "initiator_style": profile.initiator_style,
        "summary": profile.summary,
    }
    return {
        "user_id": user_id,
        "first_name": user.display_name.split()[0] if user.display_name else "Member",
        "is_demo": user.is_demo,
        "shared": {field: allowed[field] for field in fields if field in allowed},
    }
