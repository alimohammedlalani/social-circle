from __future__ import annotations

from math import ceil
from typing import Any

from fastapi import HTTPException
from sqlmodel import Session, select

from app.models.circles import CircleState, Membership
from app.models.interactions import Activity, ActivityTurn
from app.models.users import User

TEMPLATES = {
    "intro_round": ("A small introduction", "Share one small thing you are curious about."),
    "interest_question": ("Shared-interest question", "What draws you to one shared interest?"),
    "paired": ("Paired conversation", "Reply to a partner’s thought with one follow-up question."),
}


def serialize_activity(session: Session, activity: Activity, viewer_id: str) -> dict[str, Any]:
    """Serialize an activity without ever exposing other members' skipped flags."""
    turns = list(
        session.exec(select(ActivityTurn).where(ActivityTurn.activity_id == activity.id)).all()
    )
    turns.sort(key=lambda t: t.order_no)
    first_names: dict[str, str] = {}
    for t in turns:
        user = session.get(User, t.user_id)
        first_names[t.user_id] = (
            user.display_name.split()[0] if user and user.display_name else "Member"
        )

    pending_turns = [t for t in turns if t.response is None and not t.skipped]
    current_turn = pending_turns[0] if (pending_turns and activity.status == "active") else None
    viewer_turn = next((t for t in turns if t.user_id == viewer_id), None)
    my_state = (
        "responded"
        if viewer_turn and viewer_turn.response is not None
        else "skipped"
        if viewer_turn and viewer_turn.skipped
        else "pending"
    )
    quorum = max(1, min(len(turns), ceil(len(turns) / 2))) if turns else 1
    responded_count = sum(1 for t in turns if t.response is not None)

    return {
        "id": activity.id,
        "circle_id": activity.circle_id,
        "type": activity.type,
        "title": activity.title,
        "prompt": activity.prompt,
        "status": activity.status,
        "initiated_by": activity.initiated_by,
        "quorum": quorum,
        "responded_count": responded_count,
        "current_turn_user_id": current_turn.user_id if current_turn else None,
        "current_turn_first_name": (
            first_names.get(current_turn.user_id, "Member") if current_turn else None
        ),
        "is_my_turn": bool(
            current_turn is not None
            and current_turn.user_id == viewer_id
            and activity.status == "active"
        ),
        "my_state": my_state,
        # Never include `skipped` on turns in the API response.
        "turns": [
            {
                "id": t.id,
                "user_id": t.user_id,
                "first_name": first_names.get(t.user_id, "Member"),
                "order_no": t.order_no,
                "responded": t.response is not None,
                "response": t.response,
                "reply_to_turn_id": t.reply_to_turn_id,
            }
            for t in turns
        ],
    }


def current_payload(session: Session, circle_id: str, user_id: str) -> dict[str, Any]:
    _member(session, circle_id, user_id)
    state = session.get(CircleState, circle_id)
    can_create = state is not None and state.facilitation_level <= 1
    activity = session.exec(
        select(Activity).where(Activity.circle_id == circle_id, Activity.status == "active")
    ).first()
    return {
        "activity": serialize_activity(session, activity, user_id) if activity else None,
        "can_create_member_led": can_create,
    }


def current(session: Session, circle_id: str, user_id: str) -> Activity | None:
    _member(session, circle_id, user_id)
    return session.exec(
        select(Activity).where(Activity.circle_id == circle_id, Activity.status == "active")
    ).first()


def create_member_led(
    session: Session, circle_id: str, user_id: str, activity_type: str, title: str, prompt: str
) -> Activity:
    _member(session, circle_id, user_id)
    state = session.get(CircleState, circle_id)
    if state is None or state.facilitation_level > 1:
        raise HTTPException(status_code=403, detail="Member-led activities are not available yet")
    if activity_type not in TEMPLATES:
        raise HTTPException(status_code=422, detail="Invalid activity type")
    activity = Activity(
        circle_id=circle_id,
        type=activity_type,
        title=title.strip() or TEMPLATES[activity_type][0],
        prompt=prompt.strip() or TEMPLATES[activity_type][1],
        scheduled_at=state.created_at,
        status="active",
        initiated_by="member",
        starter_user_id=user_id,
    )
    session.add(activity)
    session.flush()
    members = list(
        session.exec(
            select(Membership).where(
                Membership.circle_id == circle_id, Membership.status == "active"
            )
        ).all()
    )
    members.sort(key=lambda member: (member.joined_at, member.user_id))
    for order, member in enumerate(members):
        session.add(ActivityTurn(activity_id=activity.id, user_id=member.user_id, order_no=order))
    session.commit()
    session.refresh(activity)
    return activity


def take_turn(
    session: Session, activity_id: str, user_id: str, response: str, reply_to_turn_id: str | None
) -> Activity:
    activity = session.get(Activity, activity_id)
    if activity is None:
        raise HTTPException(status_code=404, detail="Activity not found")
    _member(session, activity.circle_id, user_id)
    turn = session.exec(
        select(ActivityTurn).where(
            ActivityTurn.activity_id == activity_id, ActivityTurn.user_id == user_id
        )
    ).first()
    if turn is None:
        raise HTTPException(status_code=403, detail="No turn assigned")
    if activity.type == "paired" and not reply_to_turn_id:
        raise HTTPException(status_code=422, detail="Paired activities require reply_to_turn_id")
    if not response.strip():
        raise HTTPException(status_code=422, detail="Response cannot be empty")
    turn.response = response.strip()
    turn.reply_to_turn_id = reply_to_turn_id
    session.add(turn)
    session.flush()
    _complete_if_quorum(session, activity)
    session.commit()
    session.refresh(activity)
    return activity


def skip(session: Session, activity_id: str, user_id: str) -> Activity:
    activity = session.get(Activity, activity_id)
    if activity is None:
        raise HTTPException(status_code=404, detail="Activity not found")
    _member(session, activity.circle_id, user_id)
    turn = session.exec(
        select(ActivityTurn).where(
            ActivityTurn.activity_id == activity_id, ActivityTurn.user_id == user_id
        )
    ).first()
    if turn is None:
        raise HTTPException(status_code=403, detail="No turn assigned")
    turn.skipped = True
    session.add(turn)
    session.flush()
    _complete_if_quorum(session, activity)
    session.commit()
    return activity


def _complete_if_quorum(session: Session, activity: Activity) -> None:
    turns = list(
        session.exec(select(ActivityTurn).where(ActivityTurn.activity_id == activity.id)).all()
    )
    responded = sum(turn.response is not None for turn in turns)
    remaining = sum(turn.response is None and not turn.skipped for turn in turns)
    if responded >= ceil(len(turns) / 2) or remaining == 0:
        activity.status = "completed"
        session.add(activity)


def _member(session: Session, circle_id: str, user_id: str) -> None:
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
        raise HTTPException(status_code=403, detail="Circle membership required")
