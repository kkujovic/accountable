"""Small helpers shared by the services."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, Table, func, select

from ..models.common import field_error, not_found


def get_row(conn: Connection, table: Table, row_id: int, what: str) -> dict[str, Any]:
    row = conn.execute(select(table).where(table.c.id == row_id)).mappings().first()
    if row is None:
        raise not_found(what)
    return dict(row)


def exists(conn: Connection, table: Table, row_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == row_id)).first() is not None


def require_exists(
    conn: Connection, table: Table, row_id: int | None, field: str, what: str
) -> None:
    if row_id is not None and not exists(conn, table, row_id):
        raise field_error(field, f"{what} not found")


def count(conn: Connection, table: Table, *where) -> int:
    return conn.execute(select(func.count()).select_from(table).where(*where)).scalar_one()


def reject_null(
    data: dict[str, Any], fields: tuple[str, ...], message: str = "This field is required"
) -> None:
    for name in fields:
        if name in data and data[name] is None:
            raise field_error(name, message)


def full_name(first: str | None, last: str | None) -> str | None:
    if first is None and last is None:
        return None
    return f"{first or ''} {last or ''}".strip()
