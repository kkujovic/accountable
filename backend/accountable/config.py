"""Settings read from the environment."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB = REPO_ROOT / "data" / "accountable.db"


@dataclass(frozen=True)
class Settings:
    db_path: Path
    test_mode: bool = False
    # Fill a new database with the sample data (S1). Backend unit tests turn this off.
    seed_new_database: bool = True

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.db_path.as_posix()}"

    @classmethod
    def from_env(cls) -> "Settings":
        raw = os.environ.get("ACCOUNTABLE_DB")
        path = Path(raw) if raw else DEFAULT_DB
        if not path.is_absolute():
            path = REPO_ROOT / path
        return cls(db_path=path, test_mode=os.environ.get("ACCOUNTABLE_TEST_MODE") == "1")
