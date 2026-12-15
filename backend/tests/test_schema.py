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


RECORD_TABLES = ("organizations", "contacts", "deals", "activities")
PEOPLE_COLUMNS = ("created_by", "updated_by")


def _is_person_reference(operation) -> bool:
    """0002 adds these references in the column definitions, as SQLite allows without a
    rebuild. SQLAlchemy can't read a column-level reference's name or ON DELETE back from
    SQLite, so compare_metadata always reports them; the next test checks them instead."""
    kind, constraint = operation[0], operation[1]
    columns = [c.name for c in constraint.columns]
    return (
        kind in ("add_fk", "remove_fk")
        and constraint.table.name in RECORD_TABLES
        and len(columns) == 1
        and columns[0] in PEOPLE_COLUMNS
    )


def test_migration_matches_schema(engine):
    with engine.connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn), metadata)
    assert [op for op in diff if not _is_person_reference(op)] == []


@pytest.mark.parametrize("table", RECORD_TABLES)
def test_people_columns_reference_users_and_clear_when_a_person_goes(engine, table):
    with engine.connect() as conn:
        references = conn.execute(text(f"PRAGMA foreign_key_list({table})")).mappings().all()
        indexed = {
            row["name"] for row in conn.execute(text(f"PRAGMA index_list({table})")).mappings()
        }
    people_refs = {r["from"]: r for r in references if r["table"] == "users"}
    assert set(people_refs) == set(PEOPLE_COLUMNS)
    for column, reference in people_refs.items():
        assert reference["to"] == "id"
        assert reference["on_delete"] == "SET NULL"
        assert f"ix_{table}_{column}" in indexed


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
