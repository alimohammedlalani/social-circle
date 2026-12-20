from sqlmodel import Session

from app.models.private import ComfortCheck


def add(session: Session, check: ComfortCheck) -> ComfortCheck:
    session.add(check)
    session.commit()
    session.refresh(check)
    return check
