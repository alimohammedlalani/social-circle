from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status
from sqlmodel import Session, select

from app.models.circles import Membership
from app.models.interactions import Message
from app.models.trust import Block

MAX_MESSAGE_LENGTH = 2000


def list_messages(
    session: Session, circle_id: str, user_id: str, before_id: int | None, limit: int
) -> list[Message]:
    _require_member(session, circle_id, user_id)
    blocked = set(session.exec(select(Block.blocked_id).where(Block.blocker_id == user_id)).all())
    blocked |= set(session.exec(select(Block.blocker_id).where(Block.blocked_id == user_id)).all())
    rows = list(session.exec(select(Message).where(Message.circle_id == circle_id)).all())
    rows = [message for message in rows if message.id is not None]
    if before_id is not None:
        rows = [message for message in rows if message.id is not None and message.id < before_id]
    rows.sort(key=lambda message: message.id or 0, reverse=True)
    rows = rows[:limit]
    return [message for message in rows if message.sender_id not in blocked]


def post_message(
    session: Session,
    circle_id: str,
    user_id: str,
    content: str,
    parent_id: int | None,
    client_msg_id: str | None,
) -> Message:
    _require_member(session, circle_id, user_id)
    if not content.strip() or len(content) > MAX_MESSAGE_LENGTH:
        raise HTTPException(status_code=422, detail="Message content must be 1-2000 characters")
    if client_msg_id:
        existing = session.exec(
            select(Message).where(
                Message.circle_id == circle_id,
                Message.sender_id == user_id,
                Message.client_msg_id == client_msg_id,
            )
        ).first()
        if existing:
            return existing
    if parent_id is not None:
        parent = session.get(Message, parent_id)
        if parent is None or parent.circle_id != circle_id:
            raise HTTPException(status_code=422, detail="Parent message must belong to this Circle")
    message = Message(
        circle_id=circle_id,
        sender_type="user",
        sender_id=user_id,
        parent_id=parent_id,
        client_msg_id=client_msg_id,
        content=content.strip(),
    )
    session.add(message)
    session.commit()
    session.refresh(message)
    return message


def post_ai_message(
    session: Session, circle_id: str, text: str, meta: dict[str, object]
) -> Message:
    """The facilitator policy engine is the only authorized caller of this function."""
    if not text.strip() or len(text) > MAX_MESSAGE_LENGTH:
        raise ValueError("Invalid AI message")
    message = Message(circle_id=circle_id, sender_type="ai", content=text.strip())
    session.add(message)
    session.commit()
    session.refresh(message)
    return message


def payload(session: Session, message: Message) -> dict[str, Any]:
    from app.models.users import User

    sender = session.get(User, message.sender_id) if message.sender_id else None
    parent = session.get(Message, message.parent_id) if message.parent_id else None
    return {
        "type": "message",
        "id": message.id,
        "circle_id": message.circle_id,
        "sender_type": message.sender_type,
        "sender_id": message.sender_id,
        "sender_first_name": sender.display_name.split()[0] if sender else None,
        "is_ai": message.sender_type == "ai",
        "content": message.content,
        "created_at": message.created_at.isoformat(),
        "parent": {"id": parent.id, "content": parent.content} if parent else None,
    }


def _require_member(session: Session, circle_id: str, user_id: str) -> None:
    member = session.exec(
        select(Membership).where(
            Membership.circle_id == circle_id,
            Membership.user_id == user_id,
            Membership.status == "active",
        )
    ).first()
    if member is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Active Circle membership required"
        )
