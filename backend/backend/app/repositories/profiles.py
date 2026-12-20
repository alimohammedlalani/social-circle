from typing import Any, cast

from sqlmodel import Session

from app.models.users import Profile, User


def by_user_id(session: Session, user_id: str) -> Profile | None:
    return session.get(Profile, user_id)


def update_or_create(session: Session, user_id: str, values: dict[str, Any]) -> None:
    year_band = values.pop("year_band", None)
    language = values.pop("language", None)
    user = session.get(User, user_id)
    if user is not None:
        if isinstance(year_band, str) and year_band.strip():
            user.year_band = year_band.strip()
        if isinstance(language, str) and language.strip():
            user.language = language.strip()
        session.add(user)

    profile = by_user_id(session, user_id)
    if profile is None:
        profile = Profile(
            user_id=user_id,
            interests=cast(list[str], values["interests"]),
            adjacent_interests=cast(list[str], values["adjacent_interests"]),
            goal=cast(str, values["goal"]),
            availability=cast(list[str], values["availability"]),
            initiator_style=cast(str, values["initiator_style"]),
            shared_fields=cast(list[str], values["shared_fields"]),
            summary=cast(str | None, values["summary"]),
        )
    else:
        for name, value in values.items():
            setattr(profile, name, value)
    session.add(profile)
    session.commit()
    from app.services.circles import enqueue_forming

    enqueue_forming(session, user_id)
