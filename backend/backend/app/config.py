from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_JWT_SECRET = "development-only-secret"


class Settings(BaseSettings):
    # This path is deliberately explicit. Production must point it at the
    # host's mounted persistent volume (for example /var/data/social_circles.db).
    database_url: str = "sqlite:///./data/social_circles.db"
    llm_model: str = "gemini-2.0-flash"
    llm_mock: bool = True
    llm_timeout_seconds: float = Field(default=6.0, ge=1.0, le=60.0)
    gemini_api_key: str | None = None
    jwt_secret: str = Field(default=DEFAULT_JWT_SECRET, min_length=16)
    cors_origins: list[str] = ["http://localhost:5173"]
    allowed_origins: list[str] = []
    env: str = "dev"
    demo_reseed_on_boot: bool = False
    demo_admin_enabled: bool = False
    demo_public: bool = False
    demo_persona_password: str = "Demo@2026"
    admin_email: str | None = None
    admin_password: str | None = None
    frontend_dist_dir: str | None = None
    college_email_domains: list[str] = ["iiit.ac.in", "uohyd.ac.in", "osmania.ac.in"]

    model_config = SettingsConfigDict(
        env_file=(BACKEND_ROOT / ".env", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("cors_origins", "allowed_origins", mode="before")
    @classmethod
    def parse_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("college_email_domains", mode="before")
    @classmethod
    def parse_email_domains(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [domain.strip().lower() for domain in value.split(",") if domain.strip()]
        return value

    @model_validator(mode="after")
    def validate_production_settings(self) -> Settings:
        if self.env == "production" and (
            not self.jwt_secret
            or self.jwt_secret == DEFAULT_JWT_SECRET
            or len(self.jwt_secret) < 16
        ):
            raise ValueError("JWT_SECRET must be set to a strong secret in production")
        if self.env == "production" and self.demo_persona_password == "Demo@2026":
            self.demo_persona_password = ""
        if not (
            self.database_url.startswith("sqlite")
            or self.database_url.startswith("postgresql")
            or self.database_url.startswith("postgres://")
        ):
            raise ValueError("DATABASE_URL must be a sqlite or postgresql URL")
        if not self.allowed_origins:
            self.allowed_origins = list(self.cors_origins)
        return self

    @property
    def resolved_database_url(self) -> str:
        """Resolve relative SQLite paths against the backend root, never cwd."""
        prefix = "sqlite:///"
        if self.database_url.startswith(prefix) and not self.database_url.endswith(":memory:"):
            raw_path = self.database_url[len(prefix) :]
            if raw_path:
                path = Path(raw_path).expanduser()
                if not path.is_absolute():
                    path = BACKEND_ROOT / path
                return f"{prefix}{path.resolve().as_posix()}"
        return self.database_url

    def ensure_database_directory(self) -> None:
        """Create the parent directory for a file-backed SQLite database."""
        prefix = "sqlite:///"
        resolved = self.resolved_database_url
        if resolved.startswith(prefix) and not resolved.endswith(":memory:"):
            Path(resolved[len(prefix) :]).parent.mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    return Settings()
