from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, status
from sqlmodel import Session

from app.config import get_settings
from app.db import get_session
from app.models.users import User
from app.repositories.users import by_id
from app.services.auth import decode_jwt

SessionDep = Annotated[Session, Depends(get_session)]


def get_current_user(
    session: SessionDep, st_circles_token: str | None = Cookie(default=None)
) -> User:
    if st_circles_token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required"
        )
    payload = decode_jwt(st_circles_token, get_settings().jwt_secret)
    user = by_id(session, payload["sub"])
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required"
        )
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_admin(user: CurrentUser) -> User:
    if not user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Administrator access required"
        )
    return user


AdminUser = Annotated[User, Depends(require_admin)]
