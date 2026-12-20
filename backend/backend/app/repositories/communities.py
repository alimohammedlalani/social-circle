from __future__ import annotations

from sqlmodel import Session, select

from app.models.communities import Community, CommunityMember, Reply, Thanks, Thread


def list_visible(session: Session) -> list[Community]:
    return list(session.exec(select(Community).order_by(Community.name)).all())


def get(session: Session, community_id: str) -> Community | None:
    return session.get(Community, community_id)


def create(session: Session, community: Community) -> Community:
    session.add(community)
    session.commit()
    session.refresh(community)
    return community


def is_member(session: Session, community_id: str, user_id: str) -> bool:
    return session.get(CommunityMember, (community_id, user_id)) is not None


def join(session: Session, community_id: str, user_id: str) -> None:
    if not is_member(session, community_id, user_id):
        session.add(CommunityMember(community_id=community_id, user_id=user_id))
        session.commit()


def leave(session: Session, community_id: str, user_id: str) -> None:
    member = session.get(CommunityMember, (community_id, user_id))
    if member:
        session.delete(member)
        session.commit()


def threads(session: Session, community_id: str) -> list[Thread]:
    return list(
        session.exec(
            select(Thread).where(
                Thread.community_id == community_id, Thread.moderation_status != "removed"
            )
        ).all()
    )


def thread(session: Session, thread_id: str) -> Thread | None:
    return session.get(Thread, thread_id)


def add_thread(session: Session, value: Thread) -> Thread:
    session.add(value)
    session.commit()
    session.refresh(value)
    return value


def replies(session: Session, thread_id: str) -> list[Reply]:
    return list(
        session.exec(
            select(Reply).where(Reply.thread_id == thread_id, Reply.moderation_status != "removed")
        ).all()
    )


def reply(session: Session, reply_id: str) -> Reply | None:
    return session.get(Reply, reply_id)


def add_reply(session: Session, value: Reply) -> Reply:
    session.add(value)
    session.commit()
    session.refresh(value)
    return value


def mark_helped(session: Session, value: Reply) -> None:
    if not value.helped_asker:
        value.helped_asker = True
        session.add(value)
        session.commit()


def add_thanks(session: Session, value: Thanks) -> Thanks:
    session.add(value)
    session.commit()
    session.refresh(value)
    return value


def notes_for(session: Session, user_id: str) -> list[Thanks]:
    return list(session.exec(select(Thanks).where(Thanks.to_user == user_id)).all())


def notes_sent_by(session: Session, user_id: str) -> list[Thanks]:
    return list(session.exec(select(Thanks).where(Thanks.from_user == user_id)).all())
