"""Settings read from the environment and from `.env` at the repo root (R1, R2, R9)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from dotenv import dotenv_values

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"
DOTENV_PATH = REPO_ROOT / ".env"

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


@dataclass(frozen=True)
class Settings:
    db_path: Path
    test_mode: bool = False
    # Fill a new database with the sample data (S1). Backend unit tests turn this off.
    seed_new_database: bool = True
    # Postgres on Supabase, when DATABASE_URL is set (R2). Otherwise the SQLite file.
    postgres_url: str | None = None
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None

    @property
    def is_postgres(self) -> bool:
        return self.postgres_url is not None

    @property
    def database_url(self) -> str:
        if self.postgres_url is not None:
            return self.postgres_url
        return f"sqlite:///{self.db_path.as_posix()}"

    def require_supabase(self) -> None:
        """Outside test mode, refuse to start without the Supabase settings (R3)."""
        if self.test_mode:
            return
        values = {
            "SUPABASE_URL": self.supabase_url,
            "SUPABASE_PUBLISHABLE_KEY": self.supabase_publishable_key,
        }
        missing = [name for name, value in values.items() if not value]
        if missing:
            raise MissingSettingError(
                f"Accountable can't start: set {' and '.join(missing)} in .env "
                "(see .env.example and docs/STATUS.md)."
            )

    @classmethod
    def from_env(
        cls, environ: Mapping[str, str] | None = None, dotenv_path: Path | None = None
    ) -> Settings:
        """Read the settings. In test mode `.env`, DATABASE_URL and Supabase are ignored (R9)."""
        environ = os.environ if environ is None else environ
        test_mode = environ.get("ACCOUNTABLE_TEST_MODE") == "1"
        values: dict[str, str | None] = {}
        if not test_mode:
            values.update(dotenv_values(dotenv_path or DOTENV_PATH))
        values.update(environ)

        raw_db = values.get("ACCOUNTABLE_DB")
        path = Path(raw_db) if raw_db else DEFAULT_DB
        if not path.is_absolute():
            path = REPO_ROOT / path
        if test_mode:
            return cls(db_path=path, test_mode=True)

        database_url = values.get("DATABASE_URL")
        return cls(
            db_path=path,
            postgres_url=_sqlalchemy_url(database_url) if database_url else None,
            supabase_url=(values.get("SUPABASE_URL") or "").rstrip("/") or None,
            supabase_publishable_key=values.get("SUPABASE_PUBLISHABLE_KEY") or None,
        )
