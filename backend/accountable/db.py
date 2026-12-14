"""Database engine and the per-request connection."""

from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import Connection, DateTime, Engine, create_engine, event
from sqlalchemy.types import TypeDecorator

from .config import Settings


class UTCDateTime(TypeDecorator):
    """Stores times as UTC and always hands back timezone-aware UTC datetimes."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Times must be timezone-aware")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        return value.replace(tzinfo=UTC)


def make_engine(settings: Settings) -> Engine:
    settings.db_path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(
        settings.database_url,
        connect_args={"check_same_thread": False, "timeout": 30},
    )

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_connection, _record):
        # SQLite ignores foreign keys unless asked, on every connection (Risk 7).
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def get_conn(request: Request) -> Iterator[Connection]:
    """A connection inside a transaction: committed on success, rolled back on error.

    Routes take it as `DbConnection`, which sets `scope="function"`. With FastAPI's default
    scope the commit runs after the response has been sent, so a client could refetch and
    read the old rows, or be told a save worked when the commit then failed (G2).
    """
    engine: Engine = request.app.state.engine
    with engine.begin() as conn:
        yield conn


DbConnection = Annotated[Connection, Depends(get_conn, scope="function")]
