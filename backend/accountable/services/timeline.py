"""Timelines (D5, C5) and the entries behind recent activity (H6). Newest first (A4)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, select

from ..schema import activities, contacts, deals, organizations, stage_changes
from . import people
from .common import full_name, get_row


def _activity_rows(conn: Connection, *where, limit: int | None = None) -> list[dict[str, Any]]:
    deal_org = organizations.alias("deal_org")
    contact_org = organizations.alias("contact_org")
    q = (
        select(
            activities,
            contacts.c.first_name,
            contacts.c.last_name,
            deals.c.name.label("deal_name"),
            deal_org.c.name.label("deal_org_name"),
            contact_org.c.name.label("contact_org_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id)
            .outerjoin(deals, activities.c.deal_id == deals.c.id)
            .outerjoin(deal_org, deals.c.organization_id == deal_org.c.id)
            .outerjoin(contact_org, contacts.c.organization_id == contact_org.c.id)
        )
        .where(*where)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )
    if limit:
        q = q.limit(limit)
    out = []
    for r in conn.execute(q).mappings():
        out.append(
            {
                "kind": "activity",
                "id": r["id"],
                "at": r["occurred_at"],
                "type": r["type"],
                "description": r["description"],
                "follow_up_date": r["follow_up_date"],
                "follow_up_done": r["follow_up_done"],
                "contact_id": r["contact_id"],
                "contact_name": full_name(r["first_name"], r["last_name"]),
                "deal_id": r["deal_id"],
                "deal_name": r["deal_name"],
                "organization_name": r["deal_org_name"] or r["contact_org_name"],
                "created_by": r["created_by"],
                "updated_by": r["updated_by"],
            }
        )
    return people.attach(conn, out)


def _stage_change_rows(conn: Connection, *where, limit: int | None = None) -> list[dict[str, Any]]:
    q = (
        select(
            stage_changes, deals.c.name.label("deal_name"), organizations.c.name.label("org_name")
        )
        .select_from(
            stage_changes.join(deals, stage_changes.c.deal_id == deals.c.id).outerjoin(
                organizations, deals.c.organization_id == organizations.c.id
            )
        )
        .where(*where)
        .order_by(stage_changes.c.changed_at.desc(), stage_changes.c.id.desc())
    )
    if limit:
        q = q.limit(limit)
    return [
        {
            "kind": "stage_change",
            "id": r["id"],
            "at": r["changed_at"],
            "from_stage": r["from_stage"],
            "to_stage": r["to_stage"],
            "deal_id": r["deal_id"],
            "deal_name": r["deal_name"],
            "organization_name": r["org_name"],
        }
        for r in conn.execute(q).mappings()
    ]


def newest_first(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    # Ties: stage changes after activities logged at the same moment, then by id.
    return sorted(entries, key=lambda e: (e["at"], e["kind"] == "activity", e["id"]), reverse=True)


def deal_timeline(conn: Connection, deal_id: int) -> list[dict[str, Any]]:
    get_row(conn, deals, deal_id, "Deal")
    entries = _activity_rows(conn, activities.c.deal_id == deal_id) + _stage_change_rows(
        conn, stage_changes.c.deal_id == deal_id
    )
    return newest_first(entries)


def contact_timeline(conn: Connection, contact_id: int) -> list[dict[str, Any]]:
    """Their own activities, plus activities and stage changes of deals where they're the
    main contact now (C5, Concern 11)."""
    get_row(conn, contacts, contact_id, "Contact")
    deal_ids = select(deals.c.id).where(deals.c.main_contact_id == contact_id)
    own = _activity_rows(conn, activities.c.contact_id == contact_id)
    on_deals = _activity_rows(conn, activities.c.deal_id.in_(deal_ids))
    changes = _stage_change_rows(conn, stage_changes.c.deal_id.in_(deal_ids))
    for e in on_deals + changes:
        e["from_other_record"] = True
    return newest_first(own + on_deals + changes)


def recent(conn: Connection, limit: int = 10) -> list[dict[str, Any]]:
    """The latest activities and stage changes, everywhere (H6)."""
    entries = _activity_rows(conn, limit=limit) + _stage_change_rows(conn, limit=limit)
    return newest_first(entries)[:limit]
