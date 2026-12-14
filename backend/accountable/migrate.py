"""Run the Alembic migrations at startup."""

from __future__ import annotations

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, MetaData, Table, inspect

MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"


def _config() -> Config:
    cfg = Config()
    cfg.set_main_option("script_location", MIGRATIONS_DIR.as_posix())
    return cfg


def is_new_database(engine: Engine) -> bool:
    """New means the migrations have never run on it (no alembic_version table)."""
    with engine.connect() as conn:
        return not inspect(conn).has_table("alembic_version")


def upgrade_to_head(engine: Engine) -> bool:
    """Upgrade to the latest schema. Returns True if the database was new."""
    was_new = is_new_database(engine)
    cfg = _config()
    with engine.begin() as conn:
        cfg.attributes["connection"] = conn
        command.upgrade(cfg, "head")
    return was_new


def drop_everything(engine: Engine) -> None:
    """Drop every table and the migration record, leaving a database that counts as new."""
    from .schema import metadata

    with engine.begin() as conn:
        metadata.drop_all(conn)
        Table("alembic_version", MetaData()).drop(conn, checkfirst=True)
