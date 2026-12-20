from sqlmodel import Session

from app.models.private import OnboardingMessage


def add(session: Session, message: OnboardingMessage) -> OnboardingMessage:
    session.add(message)
    session.commit()
    session.refresh(message)
    return message


def add_user_message(session: Session, user_id: str, content: str) -> OnboardingMessage:
    return add(session, OnboardingMessage(user_id=user_id, role="user", content=content))
