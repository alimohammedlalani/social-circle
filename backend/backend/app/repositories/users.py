from sqlmodel import Session, select

from app.models.users import User


def by_email(session: Session, email: str) -> User | None:
    return session.exec(select(User).where(User.email == email.lower())).first()


def by_id(session: Session, user_id: str) -> User | None:
    return session.get(User, user_id)


def save(session: Session, user: User) -> User:
    session.add(user)
    session.commit()
    session.refresh(user)
    return user
