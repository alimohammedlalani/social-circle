from __future__ import annotations

from collections.abc import Generator
from typing import Any

from sqlalchemy import Engine, MetaData, event
from sqlmodel import Session, SQLModel, create_engine

from app.config import get_settings

SQLALCHEMY_NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}
metadata = MetaData(naming_convention=SQLALCHEMY_NAMING_CONVENTION)
SQLModel.metadata = metadata


def create_database_engine() -> Engine:
    settings = get_settings()
    settings.ensure_database_directory()
    database_url = settings.resolved_database_url
    is_sqlite = database_url.startswith("sqlite")
    connect_args = {"check_same_thread": False} if is_sqlite else {}
    engine = create_engine(database_url, connect_args=connect_args, pool_pre_ping=True)
    if is_sqlite:
        _configure_sqlite(engine)
    return engine


def _configure_sqlite(engine: Engine) -> None:
    @event.listens_for(engine, "connect")
    def configure_connection(dbapi_connection: Any, _connection_record: Any) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.close()


engine = create_database_engine()


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
