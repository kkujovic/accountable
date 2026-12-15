"""The people on the team: the users table (U11, Concern 18), and names and initials (U6)."""

from __future__ import annotations

from collections.abc import Iterable
from typing import TYPE_CHECKING, Any

from sqlalchemy import Connection, select
from sqlalchemy.dialects import postgresql, sqlite

from .. import clock
from ..schema import users

if TYPE_CHECKING:
    from ..auth import Person

PEOPLE_FIELDS = ("created_by", "updated_by")


def display_name(email: str, name: str | None) -> str:
    """The name set in Supabase, with its spaces tidied, or the email when there's none (U6)."""
    words = (name or "").split()
    return " ".join(words) if words else email


def initials(email: str, name: str | None) -> str:
    """The first letters of the name's first and last words, or of the email (U6)."""
    words = (name or "").split()
    if not words:
        return email[:1].upper()
    if len(words) == 1:
        return words[0][:1].upper()
    return (words[0][:1] + words[-1][:1]).upper()


def person_out(person_id: str, email: str, name: str | None) -> dict[str, str]:
    return {
        "id": person_id,
        "name": display_name(email, name),
        "initials": initials(email, name),
    }


def me_out(person: Person) -> dict[str, str]:
    return {**person_out(person.id, person.email, person.display_name), "email": person.email}


def added_by(person: Person) -> dict[str, str]:
    """The columns a new record sets: added and last changed by the same person (U7)."""
    return {"created_by": person.id, "updated_by": person.id}


def changed_by(person: Person) -> dict[str, Any]:
    """The columns a change sets (U7)."""
    return {"updated_by": person.id, "updated_at": clock.now_utc()}


def _insert_for(conn: Connection):
    if conn.dialect.name == "postgresql":
        return postgresql.insert(users)
    return sqlite.insert(users)


def keep_up_to_date(conn: Connection, person: Person) -> None:
    """Add the person to `users`, or bring their email and name up to date. Writes only when
    something changed, since it runs on every request (U11)."""
    statement = _insert_for(conn).values(
        id=person.id, email=person.email, display_name=person.display_name
    )
    conn.execute(
        statement.on_conflict_do_update(
            index_elements=[users.c.id],
            set_={
                "email": statement.excluded.email,
                "display_name": statement.excluded.display_name,
            },
            where=(users.c.email != statement.excluded.email)
            | users.c.display_name.is_distinct_from(statement.excluded.display_name),
        )
    )


def people_by_id(conn: Connection, ids: Iterable[str]) -> dict[str, dict[str, str]]:
    wanted = set(ids)
    if not wanted:
        return {}
    rows = conn.execute(select(users).where(users.c.id.in_(wanted))).mappings()
    return {r["id"]: person_out(r["id"], r["email"], r["display_name"]) for r in rows}


def attach(conn: Connection, records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Replace the person ids in `created_by` and `updated_by` with the people themselves."""
    ids = [r[f] for r in records for f in PEOPLE_FIELDS if isinstance(r.get(f), str)]
    found = people_by_id(conn, ids)
    for record in records:
        for field in PEOPLE_FIELDS:
            if isinstance(record.get(field), str):
                record[field] = found.get(record[field])
    return records


def attach_one(conn: Connection, record: dict[str, Any]) -> dict[str, Any]:
    return attach(conn, [record])[0]
