from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlmodel import Session

from app.config import Settings, get_settings
from app.models.users import Profile, User
from app.repositories.users import by_email, save

MAGIC_LINK_LIFETIME = timedelta(minutes=15)
JWT_LIFETIME = timedelta(days=7)
_magic_links: dict[str, tuple[str, datetime]] = {}


def hash_password(password: str) -> str:
    """Hash with scrypt from the standard library; passwords are never stored."""
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1)
    return f"scrypt${_b64(salt)}${_b64(digest)}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored:
        return False
    try:
        algorithm, encoded_salt, encoded_digest = stored.split("$", 2)
        if algorithm != "scrypt":
            return False
        actual = hashlib.scrypt(
            password.encode("utf-8"), salt=_unb64(encoded_salt), n=2**14, r=8, p=1
        )
        return hmac.compare_digest(actual, _unb64(encoded_digest))
    except (ValueError, TypeError):
        return False


def register(session: Session, display_name: str, email: str, password: str, college: str) -> User:
    normalized = email.lower()
    if by_email(session, normalized) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with that email already exists",
        )
    user = User(
        email=normalized,
        display_name=display_name.strip(),
        college=college.strip(),
        year_band="",
        language="",
        password_hash=hash_password(password),
    )
    save(session, user)
    session.add(Profile(user_id=user.id, goal="", initiator_style="", shared_fields=[]))
    session.commit()
    return user


def login(session: Session, email: str, password: str, settings: Settings | None = None) -> str:
    user = by_email(session, email.lower())
    if user is None or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password"
        )
    return sign_jwt({"sub": user.id}, (settings or get_settings()).jwt_secret, JWT_LIFETIME)


def request_magic_link(session: Session, email: str, settings: Settings | None = None) -> str:
    app_settings = settings or get_settings()
    normalized = email.lower()
    user = by_email(session, normalized)
    if user is None:
        domain = normalized.rsplit("@", maxsplit=1)[-1]
        user = User(
            email=normalized,
            display_name=normalized.split("@", maxsplit=1)[0],
            college="Unverified",
            year_band="unknown",
            language="English",
            verified=domain in app_settings.college_email_domains,
        )
        save(session, user)
        session.add(
            Profile(
                user_id=user.id,
                goal="friends",
                initiator_style="watch",
            )
        )
        session.commit()
    token = secrets.token_urlsafe(32)
    _magic_links[token] = (user.id, datetime.now(UTC) + MAGIC_LINK_LIFETIME)
    return token


def verify_magic_link(token: str, settings: Settings | None = None) -> str:
    app_settings = settings or get_settings()
    record = _magic_links.pop(token, None)
    if record is None or record[1] <= datetime.now(UTC):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token"
        )
    return sign_jwt({"sub": record[0]}, app_settings.jwt_secret, JWT_LIFETIME)


def sign_jwt(payload: dict[str, str], secret: str, lifetime: timedelta) -> str:
    now = datetime.now(UTC)
    body: dict[str, Any] = {
        **payload,
        "iat": int(now.timestamp()),
        "exp": int((now + lifetime).timestamp()),
    }
    header = {"alg": "HS256", "typ": "JWT"}
    encoded_header = _b64(json.dumps(header, separators=(",", ":")).encode())
    encoded_body = _b64(json.dumps(body, separators=(",", ":")).encode())
    signature = hmac.new(
        secret.encode(), f"{encoded_header}.{encoded_body}".encode(), hashlib.sha256
    ).digest()
    return f"{encoded_header}.{encoded_body}.{_b64(signature)}"


def decode_jwt(token: str, secret: str) -> dict[str, Any]:
    try:
        header, body, signature = token.split(".")
        expected = hmac.new(secret.encode(), f"{header}.{body}".encode(), hashlib.sha256).digest()
        if not hmac.compare_digest(_unb64(signature), expected):
            raise ValueError
        payload = json.loads(_unb64(body))
        if not isinstance(payload, dict) or not isinstance(payload.get("sub"), str):
            raise ValueError
        if int(payload["exp"]) <= int(datetime.now(UTC).timestamp()):
            raise ValueError
    except (KeyError, TypeError, ValueError, json.JSONDecodeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token"
        ) from None
    return payload


def _b64(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode()


def _unb64(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
