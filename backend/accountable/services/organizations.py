"""Organizations: list with counts and open value (O2), detail (O3), CRUD, delete (O4)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, delete, insert, select, update

from .. import clock
from ..models.organizations import OrganizationIn, OrganizationPatch
from ..schema import contacts, deals, organizations
from . import deals as deal_service
from .common import count, get_row, reject_null


def _with_figures(
    org: dict[str, Any], contact_count: int, org_deals: list[dict[str, Any]]
) -> dict[str, Any]:
    open_deals = [d for d in org_deals if d["stage"] in deal_service.stages.OPEN_STAGES]
    return {
        **org,
        "contact_count": contact_count,
        "open_deal_count": len(open_deals),
        "open_value_cents": sum(d["value_cents"] for d in open_deals),
    }


def list_organizations(conn: Connection) -> list[dict[str, Any]]:
    orgs = [
        dict(r)
        for r in conn.execute(select(organizations).order_by(organizations.c.name)).mappings()
    ]
    contact_counts: dict[int, int] = {}
    for (org_id,) in conn.execute(
        select(contacts.c.organization_id).where(contacts.c.organization_id.is_not(None))
    ):
        contact_counts[org_id] = contact_counts.get(org_id, 0) + 1
    by_org: dict[int, list[dict[str, Any]]] = {}
    for d in deal_service.list_deals(conn, deal_service.open_deals_where()):
        if d["organization_id"] is not None:
            by_org.setdefault(d["organization_id"], []).append(d)
    return [_with_figures(o, contact_counts.get(o["id"], 0), by_org.get(o["id"], [])) for o in orgs]


def get_detail(conn: Connection, org_id: int) -> dict[str, Any]:
    from .contacts import list_contacts

    org = get_row(conn, organizations, org_id, "Organization")
    org_contacts = list_contacts(conn, organization_id=org_id)
    org_deals = deal_service.list_deals(conn, deals.c.organization_id == org_id)
    org_deals.sort(key=lambda d: (d["close_date"], d["id"]), reverse=True)
    return {
        **_with_figures(org, len(org_contacts), org_deals),
        "contacts": org_contacts,
        "deals": org_deals,
    }


def create_organization(conn: Connection, body: OrganizationIn) -> dict[str, Any]:
    org_id = conn.execute(
        insert(organizations).values(**body.model_dump()).returning(organizations.c.id)
    ).scalar_one()
    return get_row(conn, organizations, org_id, "Organization")


def update_organization(conn: Connection, org_id: int, body: OrganizationPatch) -> dict[str, Any]:
    get_row(conn, organizations, org_id, "Organization")
    data = body.model_dump(include=body.model_fields_set)
    reject_null(data, ("name",))
    if data:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(**data, updated_at=clock.now_utc())
        )
    return get_row(conn, organizations, org_id, "Organization")


def delete_impact(conn: Connection, org_id: int) -> dict[str, int]:
    get_row(conn, organizations, org_id, "Organization")
    return {
        "contacts": count(conn, contacts, contacts.c.organization_id == org_id),
        "deals": count(conn, deals, deals.c.organization_id == org_id),
    }


def delete_organization(conn: Connection, org_id: int) -> None:
    get_row(conn, organizations, org_id, "Organization")
    # Contacts and deals stay, with no organization (O4): ON DELETE SET NULL.
    conn.execute(delete(organizations).where(organizations.c.id == org_id))
