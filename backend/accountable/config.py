"""Settings, read from the backend's own environment and never from `.env` (R1, R2, R9).

Two copies of the app, decided by the environment alone (R2):
- the local copy, in test mode (`ACCOUNTABLE_TEST_MODE=1`): the SQLite file and the backend's own
  stand-in for Supabase Auth. It ignores the three shared settings, so it can't reach Supabase.
- the shared app, otherwise: Postgres and Supabase Auth, which needs all three shared settings.
  `npm start` reads them from `.env` and hands them over; Render sets them itself.
"""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"

# The shared app's settings. Outside test mode the backend won't start without all three (R3).
SHARED_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")

# What the browser is told in test mode: the backend's own stand-in for Supabase Auth (U12).
# A path, which the browser makes absolute, so it works on any port.
STAND_IN_URL = "/api/test/auth"
STAND_IN_PUBLISHABLE_KEY = "stand-in-publishable-key"


class MissingSettingError(RuntimeError):
    """A setting the backend can't start without (R3)."""


def _sqlalchemy_url(raw: str) -> str:
    """Supabase hands out `postgresql://` addresses; SQLAlchemy needs the driver named."""
    for prefix in ("postgresql://", "postgres://"):
        if raw.startswith(prefix):
            return "postgresql+psycopg://" + raw.removeprefix(prefix)
    return raw


def _and(names: list[str]) -> str:
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


@dataclass(frozen=True)
class Settings:
    db_path: Path
    test_mode: bool = False
    # Fill a new database with the sample data (S1). Backend unit tests turn this off.
    seed_new_database: bool = True
    # Postgres on Supabase in the shared app (R2). Otherwise the SQLite file.
    postgres_url: str | None = None
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    # Set by from_env outside test mode, where the database must be Postgres too (R3). Unit tests
    # build Settings directly, on SQLite with made-up Supabase settings, and leave it off.
    needs_postgres: bool = False

    @property
    def is_postgres(self) -> bool:
        return self.postgres_url is not None

    @property
    def database_url(self) -> str:
        if self.postgres_url is not None:
            return self.postgres_url
        return f"sqlite:///{self.db_path.as_posix()}"

    def require_supabase(self) -> None:
        """Outside test mode, refuse to start without the shared app's settings (R3)."""
        if self.test_mode:
            return
        values = {
            "DATABASE_URL": self.postgres_url if self.needs_postgres else "not needed",
            "SUPABASE_URL": self.supabase_url,
            "SUPABASE_PUBLISHABLE_KEY": self.supabase_publishable_key,
        }
        missing = [name for name, value in values.items() if not value]
        if missing:
            raise MissingSettingError(
                f"Accountable can't start: set {_and(missing)}. The shared app needs all of "
                f"{_and(list(SHARED_SETTINGS))} (npm start reads them from .env). "
                "For the local copy on SQLite, run npm run dev."
            )

    @classmethod
    def local(cls, environ: Mapping[str, str] | None = None) -> Settings:
        """The local copy: the SQLite file at ACCOUNTABLE_DB, in test mode (R2, U12)."""
        environ = os.environ if environ is None else environ
        raw_db = environ.get("ACCOUNTABLE_DB")
        path = Path(raw_db) if raw_db else DEFAULT_DB
        if not path.is_absolute():
            path = REPO_ROOT / path
        return cls(db_path=path, test_mode=True)

    @classmethod
    def from_env(cls, environ: Mapping[str, str] | None = None) -> Settings:
        """The local copy in test mode, otherwise the shared app (R2)."""
        environ = os.environ if environ is None else environ
        if environ.get("ACCOUNTABLE_TEST_MODE") == "1":
            return cls.local(environ)
        values = {name: (environ.get(name) or "").strip() for name in SHARED_SETTINGS}
        return cls(
            db_path=DEFAULT_DB,
            postgres_url=_sqlalchemy_url(values["DATABASE_URL"]) or None,
            supabase_url=values["SUPABASE_URL"].rstrip("/") or None,
            supabase_publishable_key=values["SUPABASE_PUBLISHABLE_KEY"] or None,
            needs_postgres=True,
        )
