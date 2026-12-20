from datetime import timedelta

import pytest
from fastapi import HTTPException

from app.services.auth import decode_jwt, sign_jwt


def test_tampered_jwt_is_rejected() -> None:
    token = sign_jwt({"sub": "user"}, "test-secret-at-least-16", timedelta(days=7))
    with pytest.raises(HTTPException) as error:
        decode_jwt(token + "x", "test-secret-at-least-16")
    assert error.value.status_code == 401


def test_expired_jwt_is_rejected() -> None:
    token = sign_jwt({"sub": "user"}, "test-secret-at-least-16", timedelta(seconds=-1))
    with pytest.raises(HTTPException) as error:
        decode_jwt(token, "test-secret-at-least-16")
    assert error.value.status_code == 401
