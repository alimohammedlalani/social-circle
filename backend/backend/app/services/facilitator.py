from __future__ import annotations

from typing import Final

from sqlmodel import Session, select

from app.llm.gateway import generate_with_meta
from app.models.circles import Circle, CircleState, Membership
from app.models.interactions import FacilitatorEvent, Message
from app.services.chat import post_ai_message
from app.services.clock import week_of
from app.services.context_builder import build_circle_context

CEILING: Final[dict[int, int]] = {0: 3, 1: 3, 2: 2, 3: 1, 4: 0, 5: 0}
# Keyed by facilitation_level (0..3), never by week.
ALLOWED: Final[dict[int, frozenset[str]]] = {
    3: frozenset(
        {
            "welcome",
            "icebreaker",
            "introduce_activity",
            "schedule_activity",
            "nominate_starter",
            "normalise",
            "nudge",
            "starter_nudge",
            "week_transition",
            "help_reply",
        }
    ),
    2: frozenset(
        {
            "introduce_activity",
            "schedule_activity",
            "nominate_starter",
            "normalise",
            "week_transition",
            "help_reply",
        }
    ),
    1: frozenset({"nominate_starter", "starter_nudge", "help_reply"}),
    0: frozenset({"help_reply"}),
}
FALLBACKS: Final[dict[str, str]] = {
    "circle_created": "Welcome. Share one small thing you would enjoy talking about this week.",
    "activity_scheduled": "A small shared activity is ready whenever you are.",
    "starter_due": "If anyone feels like starting, a simple question is enough.",
    "week_2_start": "A quieter week is normal. Try one easy question about a shared interest.",
    "activity_completed": "Thanks for making space for each other.",
    "week_4_start": "You can decide together what would feel useful next.",
    "help_requested": "I can offer a small prompt if that would help.",
}
TRIGGERS: Final[dict[str, str]] = {
    "circle_created": "welcome",
    "activity_scheduled": "schedule_activity",
    "starter_due": "starter_nudge",
    "week_2_start": "week_transition",
    "activity_completed": "week_transition",
    "week_4_start": "week_transition",
    "help_requested": "help_reply",
}


def facilitation_level(state: CircleState) -> int:
    """Health flags may retain the AI at a higher level, never lower it than the ceiling."""
    ceiling = CEILING.get(state.week, 0)
    unhealthy = any(state.health_flags.values())
    return (
        max(ceiling, state.facilitation_level)
        if unhealthy
        else min(state.facilitation_level, ceiling)
    )


def compute_health_flags(session: Session, circle_id: str) -> dict[str, bool]:
    active = list(
        session.exec(
            select(Membership).where(
                Membership.circle_id == circle_id, Membership.status == "active"
            )
        ).all()
    )
    messages = list(
        session.exec(
            select(Message).where(Message.circle_id == circle_id, Message.sender_type == "user")
        ).all()
    )
    sender_ids = [message.sender_id for message in messages if message.sender_id]
    max_share = max(
        (sender_ids.count(member.user_id) / len(sender_ids) for member in active), default=0
    )
    state = session.get(CircleState, circle_id)
    week = state.week if state else 0
    no_interaction = sum(member.user_id not in sender_ids for member in active)
    return {
        "stalled": not bool(sender_ids),
        "low_reciprocity": len(set(sender_ids)) < 2 and len(sender_ids) > 0,
        "dominant_voice": max_share > 0.6,
        "two_quiet_members": week >= 2 and no_interaction >= 2,
        "low_membership": len(active) < 4,
    }


def tick(
    session: Session, circle_id: str, event_type: str | None = None, help_text: str | None = None
) -> FacilitatorEvent:
    circle = session.get(Circle, circle_id)
    state = session.get(CircleState, circle_id)
    if circle is None or state is None:
        raise ValueError("Circle and state are required")
    state.week = week_of(session, circle)
    state.stage = min(5, max(1, state.week + 1))
    state.health_flags = compute_health_flags(session, circle_id)
    state.facilitation_level = facilitation_level(state)
    event = event_type or _next_trigger(session, circle_id, state.week)
    action = TRIGGERS[event]
    if action not in ALLOWED[state.facilitation_level]:
        row = FacilitatorEvent(
            circle_id=circle_id,
            event_type=event,
            permitted_action=action,
            generated_text="",
            used_fallback=True,
            status="suppressed",
        )
        session.add(row)
        session.commit()
        return row
    context = build_circle_context(session, circle_id, event)
    if help_text is not None:
        context["text"] = help_text
    result, used_fallback, _task = generate_with_meta(
        "R4" if event == "help_requested" else "R3", context
    )
    text = str(result.get("text", "")).strip()
    if not text:
        text = FALLBACKS[event]
        used_fallback = True
    post_ai_message(session, circle_id, text, {"event_type": event})
    row = FacilitatorEvent(
        circle_id=circle_id,
        event_type=event,
        permitted_action=action,
        generated_text=text,
        used_fallback=used_fallback,
        status="posted",
    )
    session.add(row)
    session.commit()
    return row


def _next_trigger(session: Session, circle_id: str, week: int) -> str:
    if week == 0:
        return "circle_created"
    if week == 2:
        return "week_2_start"
    if week >= 4:
        return "week_4_start"
    return "starter_due"
