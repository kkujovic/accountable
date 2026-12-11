"""Alembic environment. Uses the connection handed over by accountable.migrate when there is one."""

from alembic import context
from sqlalchemy import create_engine

from accountable.config import Settings
from accountable.schema import metadata

config = context.config


def _run(connection) -> None:  # noqa: ANN001
    context.configure(
        connection=connection,
        target_metadata=metadata,
        render_as_batch=True,  # SQLite can't ALTER most things (Risk 7)
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connection = config.attributes.get("connection")
    if connection is not None:
        _run(connection)
        return
    engine = create_engine(Settings.from_env().database_url)
    with engine.connect() as conn:
        _run(conn)


if context.is_offline_mode():
    raise SystemExit("Accountable runs migrations online only.")
run_migrations_online()
