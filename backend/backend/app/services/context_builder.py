from __future__ import annotations

from typing import Any

from sqlmodel import Session, select

from app.models.circles import CircleState, Membership
from app.models.interactions import Activity, Message
from app.models.users import Profile, User

SHARED_PROFILE_FIELDS = frozenset(
    {
        "interests",
        "adjacent_interests",
        "goal",
        "availability",
        "initiator_style",
        "summary",
    }
)


def build_circle_context(session: Session, circle_id: str, event: str) -> dict[str, Any]:
    """Return strictly JSON-serializable primitives using only consented member fields."""
    members = session.exec(
        select(Membership).where(Membership.circle_id == circle_id, Membership.status == "active")
    ).all()
    profiles: list[dict[str, Any]] = []
    first_names: dict[str, str] = {}
    for member in members:
        user = session.get(User, member.user_id)
        if user is not None:
            first_names[member.user_id] = (
                user.display_name.split()[0] if user.display_name else "Member"
            )
        profile = session.get(Profile, member.user_id)
        if profile is None:
            continue
        consented = {
            field: getattr(profile, field)
            for field in member.consent_fields
            if field in SHARED_PROFILE_FIELDS
        }
        if consented:
            profiles.append(consented)

    raw_messages = sorted(
        session.exec(select(Message).where(Message.circle_id == circle_id)).all(),
        key=lambda m: m.id or 0,
    )
    messages = [
        {
            "sender_type": msg.sender_type,
            "sender": (
                "AI facilitator"
                if msg.sender_type == "ai"
                else first_names.get(msg.sender_id or "", "Member")
            ),
            "content": msg.content,
            "parent_id": msg.parent_id,
        }
        for msg in raw_messages
    ]

    raw_activities = session.exec(select(Activity).where(Activity.circle_id == circle_id)).all()
    activities = [
        {"title": act.title, "type": act.type, "status": act.status} for act in raw_activities
    ]

    circle_state = session.get(CircleState, circle_id)
    state_payload: dict[str, int] | None = (
        {
            "week": circle_state.week,
            "stage": circle_state.stage,
            "level": circle_state.facilitation_level,
        }
        if circle_state is not None
        else None
    )

    return {
        "event": event,
        "circle_id": circle_id,
        "members": profiles,
        "messages": messages,
        "activities": activities,
        "state": state_payload,
    }
