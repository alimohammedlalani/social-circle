from sqlmodel import Session

from app.models.circles import Circle


def create(session: Session, circle: Circle) -> Circle:
    session.add(circle)
    session.commit()
    session.refresh(circle)
    return circle
