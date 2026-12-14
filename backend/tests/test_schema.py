from datetime import UTC, date, datetime

import pytest
from accountable.schema import activities, contacts, deals, metadata, organizations
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import insert, text
from sqlalchemy.exc import IntegrityError

NOW = datetime(2026, 12, 11, tzinfo=UTC)


def _org(conn) -> int:
    return conn.execute(insert(organizations).values(name="Acme")).inserted_primary_key[0]


def _deal(conn, **values) -> int:
    row = {
        "name": "D",
        "stage": "new",
        "value_cents": 100,
        "probability": 10,
        "close_date": date(2026, 12, 31),
    }
    row.update(values)
    return conn.execute(insert(deals).values(**row)).inserted_primary_key[0]


def test_foreign_keys_are_on(engine):
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_migration_matches_schema(engine):
    with engine.connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn), metadata)
    assert diff == []


def test_unknown_foreign_key_is_rejected(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(contacts).values(first_name="A", last_name="B", organization_id=999))


@pytest.mark.parametrize(
    "values",
    [
        {"stage": "closed"},
        {"value_cents": -1},
        {"probability": 101},
        {"probability": -1},
        {"lost_reason": "x" * 201},
    ],
)
def test_deal_checks(engine, values):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        _deal(conn, **values)


def test_contact_status_check(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(contacts).values(first_name="A", last_name="B", status="vip"))


def test_contact_status_defaults_to_lead(engine):
    with engine.begin() as conn:
        cid = conn.execute(
            insert(contacts).values(first_name="A", last_name="B")
        ).inserted_primary_key[0]
        assert conn.execute(contacts.select().where(contacts.c.id == cid)).one().status == "lead"


def test_activity_type_check(engine):
    with engine.begin() as conn:
        cid = conn.execute(
            insert(contacts).values(first_name="A", last_name="B")
        ).inserted_primary_key[0]
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(activities).values(
                type="meeting", contact_id=cid, description="x", occurred_at=NOW
            )
        )


def test_activity_needs_exactly_one_parent(engine):
    with engine.begin() as conn:
        cid = conn.execute(
            insert(contacts).values(first_name="A", last_name="B")
        ).inserted_primary_key[0]
        did = _deal(conn, organization_id=_org(conn))
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(activities).values(
                type="note", contact_id=cid, deal_id=did, description="x", occurred_at=NOW
            )
        )
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(activities).values(type="note", description="x", occurred_at=NOW))
    with engine.begin() as conn:
        conn.execute(
            insert(activities).values(type="note", contact_id=cid, description="x", occurred_at=NOW)
        )
        conn.execute(
            insert(activities).values(type="note", deal_id=did, description="x", occurred_at=NOW)
        )


def test_times_come_back_as_utc(engine):
    with engine.begin() as conn:
        oid = _org(conn)
        row = conn.execute(organizations.select().where(organizations.c.id == oid)).one()
    assert row.created_at.tzinfo is UTC
