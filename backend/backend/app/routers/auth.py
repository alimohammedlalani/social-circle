from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel

from app.config import get_settings
from app.deps import SessionDep
from app.repositories.users import by_email
from app.schemas.auth import (
    LoginRequest,
    MagicLinkRequest,
    MagicLinkResponse,
    RegisterRequest,
    TokenResponse,
    VerifyRequest,
)
from app.services.auth import (
    JWT_LIFETIME,
    login,
    register,
    request_magic_link,
    sign_jwt,
    verify_magic_link,
)
from app.services.rate_limit import check

router = APIRouter(prefix="/auth", tags=["auth"])
DEMO_PERSONA_EMAILS: dict[str, str] = {
    "meera": "meera@demo.stcircles.app",
    "imran": "imran@demo.stcircles.app",
    "sneha": "sneha@demo.stcircles.app",
}


class DemoLoginRequest(BaseModel):
    persona: str


def set_auth_cookie(response: Response, token: str) -> None:
    production = get_settings().env == "production"
    response.set_cookie(
        "st_circles_token",
        token,
        httponly=True,
        max_age=7 * 24 * 60 * 60,
        samesite="lax",
        secure=production,
    )


@router.post("/register", response_model=TokenResponse, status_code=201)
def register_account(
    payload: RegisterRequest, request: Request, response: Response, session: SessionDep
) -> TokenResponse:
    check(f"register:{request.client.host if request.client else 'unknown'}")
    user = register(
        session, payload.display_name, str(payload.email), payload.password, payload.college
    )
    token = login(session, user.email, payload.password)
    set_auth_cookie(response, token)
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
def login_account(
    payload: LoginRequest, request: Request, response: Response, session: SessionDep
) -> TokenResponse:
    check(f"login:{request.client.host if request.client else 'unknown'}")
    token = login(session, str(payload.email), payload.password)
    set_auth_cookie(response, token)
    return TokenResponse(access_token=token)


@router.post("/logout", status_code=204)
def logout(response: Response) -> Response:
    production = get_settings().env == "production"
    response.delete_cookie(
        "st_circles_token",
        samesite="lax",
        secure=production,
    )
    return response


@router.post("/magic-link", response_model=MagicLinkResponse)
def magic_link(
    payload: MagicLinkRequest, request: Request, session: SessionDep
) -> MagicLinkResponse:
    check(f"magic-link:{request.client.host if request.client else 'unknown'}")
    settings = get_settings()
    token = request_magic_link(session, str(payload.email), settings)
    return MagicLinkResponse(
        message="Magic link created", token=token if settings.env == "dev" else None
    )


@router.post("/verify", response_model=TokenResponse)
def verify(payload: VerifyRequest, request: Request, response: Response) -> TokenResponse:
    check(f"verify:{request.client.host if request.client else 'unknown'}")
    token = verify_magic_link(payload.token)
    set_auth_cookie(response, token)
    return TokenResponse(access_token=token)


@router.get("/demo-config")
def demo_config() -> dict[str, bool]:
    return {"demo_public": get_settings().demo_public}


@router.post("/demo-login", response_model=TokenResponse)
def demo_login(
    payload: DemoLoginRequest, request: Request, response: Response, session: SessionDep
) -> TokenResponse:
    settings = get_settings()
    if not settings.demo_public:
        raise HTTPException(status_code=403, detail="Public demo login is disabled")
    check(f"demo-login:{request.client.host if request.client else 'unknown'}")
    email = DEMO_PERSONA_EMAILS.get(payload.persona.strip().lower())
    if email is None:
        raise HTTPException(status_code=422, detail="Unknown demo persona")
    user = by_email(session, email)
    if user is None or not user.is_demo or user.is_admin:
        raise HTTPException(status_code=404, detail="Demo persona not seeded")
    token = sign_jwt({"sub": user.id}, settings.jwt_secret, JWT_LIFETIME)
    set_auth_cookie(response, token)
    return TokenResponse(access_token=token)
