"""The migrations: upgrading an existing database, the Postgres SQL (Concern 20), and starting
over (S1)."""

import io
from datetime import UTC, date, datetime

import pytest
from accountable.config import Settings
from accountable.db import make_engine
from accountable.migrate import MIGRATIONS_DIR, drop_everything, is_new_database, upgrade_to_head
from accountable.schema import (
    activities,
    contacts,
    deals,
    metadata,
    organizations,
    stage_changes,
)
from alembic import command
from alembic.config import Config
from sqlalchemy import insert, select

NOW = datetime(2026, 12, 1, 9, tzinfo=UTC)
RECORD_TABLES = (organizations, contacts, deals, activities)


def _config(**options: str) -> Config:
    config = Config(output_buffer=io.StringIO())
    config.set_main_option("script_location", MIGRATIONS_DIR.as_posix())
    for name, value in options.items():
        config.set_main_option(name, value)
    return config


def _rendered_sql(url: str) -> str:
    config = _config(**{"sqlalchemy.url": url})
    command.upgrade(config, "head", sql=True)
    buffer = config.output_buffer
    assert isinstance(buffer, io.StringIO)
    return buffer.getvalue()


@pytest.fixture
def engine_at_0001(tmp_path):
    engine = make_engine(Settings(db_path=tmp_path / "old.db"))
    config = _config()
    with engine.begin() as conn:
        config.attributes["connection"] = conn
        command.upgrade(config, "0001")
    yield engine
    engine.dispose()


def _old_records(conn) -> dict[str, int]:
    """Linked records as a database from before sign-in holds them, with no people columns."""
    stamp = {"created_at": NOW, "updated_at": NOW}
    org = conn.execute(insert(organizations).values(name="Old Co", **stamp)).inserted_primary_key
    contact = conn.execute(
        insert(contacts).values(
            first_name="Old", last_name="Timer", organization_id=org[0], **stamp
        )
    ).inserted_primary_key
    deal = conn.execute(
        insert(deals).values(
            name="Old deal",
            organization_id=org[0],
            main_contact_id=contact[0],
            stage="qualified",
            value_cents=100,
            probability=25,
            close_date=date(2027, 1, 1),
            **stamp,
        )
    ).inserted_primary_key
    activity = conn.execute(
        insert(activities).values(
            type="note", deal_id=deal[0], description="Met them", occurred_at=NOW, **stamp
        )
    ).inserted_primary_key
    conn.execute(
        insert(stage_changes).values(
            deal_id=deal[0], from_stage="new", to_stage="qualified", changed_at=NOW, **stamp
        )
    )
    return {"org": org[0], "contact": contact[0], "deal": deal[0], "activity": activity[0]}


def test_a_database_at_0001_upgrades_keeping_every_row_and_link(engine_at_0001):
    with engine_at_0001.begin() as conn:
        ids = _old_records(conn)

    assert upgrade_to_head(engine_at_0001) is False

    with engine_at_0001.connect() as conn:
        contact = conn.execute(select(contacts).where(contacts.c.id == ids["contact"])).one()
        deal = conn.execute(select(deals).where(deals.c.id == ids["deal"])).one()
        activity = conn.execute(select(activities).where(activities.c.id == ids["activity"])).one()
        assert contact.organization_id == ids["org"]
        assert (deal.organization_id, deal.main_contact_id) == (ids["org"], ids["contact"])
        assert activity.deal_id == ids["deal"]
        assert conn.execute(select(stage_changes)).one().deal_id == ids["deal"]
        for table in RECORD_TABLES:
            for row in conn.execute(select(table.c.created_by, table.c.updated_by)):
                assert tuple(row) == (None, None)


def test_postgres_sql_switches_on_row_level_security_for_every_table():
    sql = _rendered_sql("postgresql+psycopg://owner@db.supabase.test/postgres")
    tables = [t.name for t in metadata.sorted_tables] + ["alembic_version"]
    for table in tables:
        assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in sql, table
    assert "ADD CONSTRAINT fk_deals_created_by_users" in sql


def test_sqlite_sql_has_no_row_level_security():
    sql = _rendered_sql("sqlite:///unused.db")
    assert "ROW LEVEL SECURITY" not in sql
    assert "ADD COLUMN created_by TEXT CONSTRAINT fk_organizations_created_by_users" in sql


def test_drop_everything_leaves_a_database_that_counts_as_new(tmp_path):
    engine = make_engine(Settings(db_path=tmp_path / "gone.db"))
    upgrade_to_head(engine)
    assert not is_new_database(engine)
    drop_everything(engine)
    assert is_new_database(engine)
    assert upgrade_to_head(engine) is True
    engine.dispose()
