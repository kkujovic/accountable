"""Contacts: list with filter and organization name (C2, C3), detail (C4), CRUD, delete (C6)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, delete, func, insert, select, update

from ..auth import Person
from ..models.contacts import ContactIn, ContactPatch
from ..schema import activities, contacts, deals, organizations
from ..stages import CONTACT_STATUS_KEYS
from . import deals as deal_service
from . import people
from .common import count, get_row, reject_null, require_exists


def contact_out(row: dict[str, Any]) -> dict[str, Any]:
    return {**row, "full_name": f"{row['first_name']} {row['last_name']}"}


def list_contacts(
    conn: Connection, status: str | None = None, organization_id: int | None = None
) -> list[dict[str, Any]]:
    q = (
        select(contacts, organizations.c.name.label("organization_name"))
        .select_from(
            contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        )
        .order_by(contacts.c.last_name, contacts.c.first_name, contacts.c.id)
    )
    if status is not None:
        q = q.where(contacts.c.status == status)
    if organization_id is not None:
        q = q.where(contacts.c.organization_id == organization_id)
    return people.attach(conn, [contact_out(dict(r)) for r in conn.execute(q).mappings()])


def status_counts(conn: Connection) -> dict[str, int]:
    counts = {k: 0 for k in CONTACT_STATUS_KEYS}
    for status, n in conn.execute(
        select(contacts.c.status, func.count()).group_by(contacts.c.status)
    ):
        counts[status] = n
    return {"all": sum(counts.values()), **counts}


def get_item(conn: Connection, contact_id: int) -> dict[str, Any]:
    row = get_row(conn, contacts, contact_id, "Contact")
    org_name = None
    if row["organization_id"] is not None:
        org_name = conn.execute(
            select(organizations.c.name).where(organizations.c.id == row["organization_id"])
        ).scalar()
    return people.attach_one(conn, {**contact_out(row), "organization_name": org_name})


def get_detail(conn: Connection, contact_id: int) -> dict[str, Any]:
    item = get_item(conn, contact_id)
    org = (
        people.attach_one(
            conn, get_row(conn, organizations, item["organization_id"], "Organization")
        )
        if item["organization_id"]
        else None
    )
    their_deals = deal_service.list_deals(conn, deals.c.main_contact_id == contact_id)
    their_deals.sort(key=lambda d: (d["close_date"], d["id"]), reverse=True)
    return {**item, "organization": org, "deals": their_deals}


def create_contact(conn: Connection, body: ContactIn, actor: Person) -> dict[str, Any]:
    values = body.model_dump()
    require_exists(
        conn, organizations, values["organization_id"], "organization_id", "Organization"
    )
    contact_id = conn.execute(
        insert(contacts).values(**values, **people.added_by(actor)).returning(contacts.c.id)
    ).scalar_one()
    return get_item(conn, contact_id)


def update_contact(
    conn: Connection, contact_id: int, body: ContactPatch, actor: Person
) -> dict[str, Any]:
    get_row(conn, contacts, contact_id, "Contact")
    data = body.model_dump(include=body.model_fields_set)
    reject_null(data, ("first_name", "last_name", "status"))
    if "organization_id" in data:
        require_exists(
            conn, organizations, data["organization_id"], "organization_id", "Organization"
        )
    if data:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**data, **people.changed_by(actor))
        )
    return get_item(conn, contact_id)


def delete_impact(conn: Connection, contact_id: int) -> dict[str, int]:
    get_row(conn, contacts, contact_id, "Contact")
    return {
        "activities": count(conn, activities, activities.c.contact_id == contact_id),
        "deals": count(conn, deals, deals.c.main_contact_id == contact_id),
    }


def delete_contact(conn: Connection, contact_id: int) -> None:
    get_row(conn, contacts, contact_id, "Contact")
    # Their activities go (CASCADE); their deals stay with no main contact (SET NULL). C6.
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
