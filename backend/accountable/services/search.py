"""The top bar's search across organizations, contacts and deals (F2, F3, Concern 19).

Case is folded in Python for the search and by `lower()` for the names. On SQLite `lower()` is
Python's own (see `db.py`), so both databases fold every letter, accented ones included, the
same way. Names are ordered in code-point order on both: SQLite's default, `COLLATE "C"` on
Postgres.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import ColumnElement, Connection, Select, case, func, literal, or_, select

from ..schema import contacts, deals, organizations

GROUP_SIZE = 5
ESCAPE = "\\"


def _escape(text: str) -> str:
    """The text with LIKE's wildcards and the escape character matched as themselves."""
    for char in (ESCAPE, "%", "_"):
        text = text.replace(char, ESCAPE + char)
    return text


class _Pattern:
    """A search as LIKE patterns over lowercased names."""

    def __init__(self, q: str) -> None:
        escaped = _escape(q.strip().lower())
        self.contains = f"%{escaped}%"
        self.starts = f"{escaped}%"

    def matches(self, name: ColumnElement[str]) -> ColumnElement[bool]:
        return func.lower(name).like(self.contains, escape=ESCAPE)

    def starts_with(self, name: ColumnElement[str]) -> ColumnElement[bool]:
        return func.lower(name).like(self.starts, escape=ESCAPE)


def _code_point_order(name: ColumnElement[str], dialect: str) -> ColumnElement[str]:
    lowered = func.lower(name)
    return lowered.collate("C") if dialect == "postgresql" else lowered


def _ranked(
    query: Select, pattern: _Pattern, names: list[ColumnElement[str]], dialect: str
) -> Select:
    """Matches on any of the names, those starting with the search first, then alphabetical."""
    starts = or_(*(pattern.starts_with(n) for n in names))
    return (
        query.where(or_(*(pattern.matches(n) for n in names)))
        .order_by(
            case((starts, 0), else_=1),
            _code_point_order(names[-1], dialect),
            query.selected_columns.id,
        )
        .limit(GROUP_SIZE)
    )


def search_query(kind: str, q: str, dialect: str) -> Select:
    """The query for one group, `organizations`, `contacts` or `deals`."""
    pattern = _Pattern(q)
    if kind == "organizations":
        query = select(organizations.c.id, organizations.c.name, organizations.c.industry)
        return _ranked(query, pattern, [organizations.c.name], dialect)
    if kind == "contacts":
        full_name = contacts.c.first_name + literal(" ") + contacts.c.last_name
        query = select(
            contacts.c.id,
            full_name.label("name"),
            organizations.c.name.label("organization_name"),
        ).select_from(contacts.outerjoin(organizations))
        names = [contacts.c.first_name, contacts.c.last_name, full_name]
        return _ranked(query, pattern, names, dialect)
    query = select(
        deals.c.id,
        deals.c.name,
        organizations.c.name.label("organization_name"),
        deals.c.stage,
    ).select_from(deals.outerjoin(organizations))
    return _ranked(query, pattern, [deals.c.name], dialect)


def search(conn: Connection, q: str) -> dict[str, list[dict[str, Any]]]:
    dialect = conn.dialect.name
    return {
        kind: [dict(r) for r in conn.execute(search_query(kind, q, dialect)).mappings()]
        for kind in ("organizations", "contacts", "deals")
    }
