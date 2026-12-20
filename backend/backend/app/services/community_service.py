from __future__ import annotations

from typing import Any

from fastapi import HTTPException, status
from sqlmodel import Session

from app.models.communities import Community, ProjectPost, Reply, Thanks, Thread
from app.models.users import Profile
from app.repositories import communities, projects


def suggested(session: Session, user_id: str) -> list[Community]:
    profile = session.get(Profile, user_id)
    interests = set(profile.interests) if profile else set()
    return sorted(
        communities.list_visible(session),
        key=lambda item: len(interests & set(item.interest_tags)),
        reverse=True,
    )


def auto_join(session: Session, user_id: str) -> list[Community]:
    choices = suggested(session, user_id)[:2]
    for community in choices:
        communities.join(session, community.id, user_id)
    return choices


def create_community(
    session: Session, user_id: str, is_demo: bool, values: dict[str, Any]
) -> Community:
    community = communities.create(
        session, Community(**values, created_by=user_id, is_demo=is_demo)
    )
    # A creator is always the first member; otherwise they cannot post in the
    # community they just created.
    communities.join(session, community.id, user_id)
    return community


def create_thread(
    session: Session, community_id: str, user_id: str, values: dict[str, Any]
) -> Thread:
    require_member(session, community_id, user_id)
    return communities.add_thread(
        session, Thread(**values, community_id=community_id, author_id=user_id)
    )


def create_reply(session: Session, thread_id: str, user_id: str, body: str) -> Reply:
    thread = communities.thread(session, thread_id)
    if thread is None:
        raise HTTPException(status_code=404, detail="Thread not found")
    require_member(session, thread.community_id, user_id)
    return communities.add_reply(session, Reply(thread_id=thread_id, author_id=user_id, body=body))


def create_thanks(session: Session, user_id: str, values: dict[str, Any]) -> Thanks:
    return thank(session, user_id, Thanks(**values, from_user=user_id))


def create_project(
    session: Session, community_id: str, user_id: str, values: dict[str, Any]
) -> ProjectPost:
    require_member(session, community_id, user_id)
    return projects.create(
        session, ProjectPost(**values, community_id=community_id, author_id=user_id)
    )


def require_member(session: Session, community_id: str, user_id: str) -> None:
    if not communities.is_member(session, community_id, user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Community membership required"
        )


def helped(session: Session, user_id: str, reply_id: str) -> None:
    reply = communities.reply(session, reply_id)
    if reply is None:
        raise HTTPException(status_code=404, detail="Reply not found")
    thread = communities.thread(session, reply.thread_id)
    if thread is None or thread.author_id != user_id:
        raise HTTPException(
            status_code=403, detail="Only the thread author can mark a reply helpful"
        )
    communities.mark_helped(session, reply)


def thank(session: Session, sender_id: str, note: Thanks) -> Thanks:
    if sender_id == note.to_user:
        raise HTTPException(status_code=422, detail="Cannot thank yourself")
    return communities.add_thanks(session, note)
