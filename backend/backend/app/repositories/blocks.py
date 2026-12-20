from sqlmodel import Session

from app.models.trust import Block


def add(session: Session, blocker_id: str, blocked_id: str) -> None:
    if blocker_id == blocked_id:
        raise ValueError("Cannot block yourself")
    if session.get(Block, (blocker_id, blocked_id)) is None:
        session.add(Block(blocker_id=blocker_id, blocked_id=blocked_id))
        session.commit()


def remove(session: Session, blocker_id: str, blocked_id: str) -> None:
    block = session.get(Block, (blocker_id, blocked_id))
    if block is not None:
        session.delete(block)
        session.commit()
