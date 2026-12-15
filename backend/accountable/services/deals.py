"""Deals: list, CRUD and the stage rules (D1-D12, P7, P8).

`apply_stage_rules()` and `after_stage_set()` are the one place the stage rules live.
Create, update and the board's move all go through them.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from sqlalchemy import Connection, delete, func, insert, select, update

from .. import clock, stages
from ..auth import Person
from ..models.common import field_error
from ..models.deals import DealIn, DealPatch
from ..schema import activities, contacts, deals, organizations, stage_changes
from . import people
from .common import count, get_row, reject_null, require_exists

# ---------------------------------------------------------------- figures (one function each)


def expected_cents(value_cents: int, probability: int) -> int:
    """Expected revenue: value times probability of close."""
    return round(value_cents * probability / 100)


def days_late(stage: str, close_date: date, today: date | None = None) -> int:
    """Days an open deal is past its close date; 0 if not late (D4)."""
    if not stages.is_open(stage):
        return 0
    today = today or clock.today()
    return max(0, (today - close_date).days)


def is_late(stage: str, close_date: date, today: date | None = None) -> bool:
    return days_late(stage, close_date, today) > 0


# ---------------------------------------------------------------- listing


def _select():
    contact_name = (contacts.c.first_name + " " + contacts.c.last_name).label("main_contact_name")
    return (
        select(deals, organizations.c.name.label("organization_name"), contact_name)
        .select_from(
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
                contacts, deals.c.main_contact_id == contacts.c.id
            )
        )
        .order_by(deals.c.position, deals.c.id)
    )


def _item(row: Any, today: date) -> dict[str, Any]:
    d = dict(row)
    d["expected_cents"] = expected_cents(d["value_cents"], d["probability"])
    d["days_late"] = days_late(d["stage"], d["close_date"], today)
    d["is_late"] = d["days_late"] > 0
    return d


def list_deals(conn: Connection, *where) -> list[dict[str, Any]]:
    today = clock.today()
    rows = conn.execute(_select().where(*where)).mappings()
    return people.attach(conn, [_item(r, today) for r in rows])


def get_item(conn: Connection, deal_id: int) -> dict[str, Any]:
    rows = list_deals(conn, deals.c.id == deal_id)
    if not rows:
        get_row(conn, deals, deal_id, "Deal")  # raises 404
    return rows[0]


def get_detail(conn: Connection, deal_id: int) -> dict[str, Any]:
    from .contacts import contact_out

    item = get_item(conn, deal_id)
    org = None
    if item["organization_id"] is not None:
        org = get_row(conn, organizations, item["organization_id"], "Organization")
    contact = None
    if item["main_contact_id"] is not None:
        contact = contact_out(get_row(conn, contacts, item["main_contact_id"], "Contact"))
    people.attach(conn, [r for r in (org, contact) if r is not None])
    return {**item, "organization": org, "main_contact": contact}


def open_deals_where():
    return deals.c.stage.in_(stages.OPEN_STAGES)


def late_count(conn: Connection) -> int:
    return sum(1 for d in list_deals(conn, open_deals_where()) if d["is_late"])


# ---------------------------------------------------------------- the stage rules


def apply_stage_rules(
    values: dict[str, Any], old_stage: str | None, probability_sent: bool
) -> bool:
    """Set probability, close date and lost reason for the deal's (new) stage.

    `values` holds the deal as it will be saved and is changed in place.
    `old_stage` is None for a new deal. Returns True if the stage changed (or is new).
    """
    stage = values["stage"]
    changed = old_stage != stage

    # D8 and Concern 9: Won is always 100 and Lost always 0. On an open stage, a new
    # stage brings its own probability unless one was sent with it.
    if stage == stages.WON:
        values["probability"] = 100
    elif stage == stages.LOST:
        values["probability"] = 0
    elif changed and not probability_sent:
        values["probability"] = stages.probability_for(stage)

    # D9: becoming Won or Lost sets the close date to today. Reopening keeps it (Concern 6).
    if changed and not stages.is_open(stage):
        values["close_date"] = clock.today()

    # D11: only a Lost deal has a lost reason.
    if stage != stages.LOST:
        values["lost_reason"] = None
    return changed


def after_stage_set(
    conn: Connection,
    deal_id: int,
    old_stage: str | None,
    new_stage: str,
    main_contact_id: int | None,
    actor: Person,
) -> None:
    """Side effects of a stage change: the stage change row (D12) and the customer rule (D10).
    The contact made a customer is changed by whoever won the deal (U7)."""
    if old_stage is not None and old_stage != new_stage:
        conn.execute(
            insert(stage_changes).values(
                deal_id=deal_id,
                from_stage=old_stage,
                to_stage=new_stage,
                changed_at=clock.now_utc(),
            )
        )
    if old_stage != new_stage and new_stage == stages.WON and main_contact_id is not None:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == main_contact_id)
            .values(status="customer", **people.changed_by(actor))
        )


# ---------------------------------------------------------------- positions


def column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    q = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude is not None:
        q = q.where(deals.c.id != exclude)
    return list(conn.execute(q).scalars())


def renumber(conn: Connection, ids: list[int]) -> None:
    """Give the column dense positions 0..n-1 in the order given (P3)."""
    current = (
        dict(conn.execute(select(deals.c.id, deals.c.position).where(deals.c.id.in_(ids))).all())
        if ids
        else {}
    )
    for position, deal_id in enumerate(ids):
        if current.get(deal_id) != position:
            # Renumbering isn't a change to the deal (U7), so it keeps its updated_at.
            conn.execute(
                update(deals)
                .where(deals.c.id == deal_id)
                .values(position=position, updated_at=deals.c.updated_at)
            )


# ---------------------------------------------------------------- CRUD


def _check_lost_reason(data: dict[str, Any], stage: str) -> None:
    """D11: only a Lost deal has a lost reason. Refusing one, rather than dropping it, means a
    reason saved after a move that failed is never reported as saved."""
    if data.get("lost_reason") is not None and stage != stages.LOST:
        raise field_error("lost_reason", "Only a lost deal can have a lost reason")


def _check_links(conn: Connection, data: dict[str, Any]) -> None:
    if "organization_id" in data:
        if data["organization_id"] is None:
            raise field_error("organization_id", "Choose an organization")  # D3
        require_exists(
            conn, organizations, data["organization_id"], "organization_id", "Organization"
        )
    if "main_contact_id" in data:
        require_exists(conn, contacts, data["main_contact_id"], "main_contact_id", "Contact")


def create_deal(conn: Connection, body: DealIn, actor: Person) -> dict[str, Any]:
    values = body.model_dump()
    _check_links(conn, values)
    _check_lost_reason(values, values["stage"])
    probability_sent = values["probability"] is not None
    if not probability_sent:
        values["probability"] = stages.probability_for(values["stage"])
    apply_stage_rules(values, old_stage=None, probability_sent=probability_sent)

    # P7: new deals go to the top of their column.
    others = column_ids(conn, values["stage"])
    values["position"] = 0
    deal_id = conn.execute(
        insert(deals).values(**values, **people.added_by(actor)).returning(deals.c.id)
    ).scalar_one()
    renumber(conn, [deal_id, *others])
    after_stage_set(conn, deal_id, None, values["stage"], values["main_contact_id"], actor)
    return get_item(conn, deal_id)


def update_deal(conn: Connection, deal_id: int, body: DealPatch, actor: Person) -> dict[str, Any]:
    current = get_row(conn, deals, deal_id, "Deal")
    data = body.model_dump(include=body.model_fields_set)
    reject_null(data, ("name", "stage", "value_cents", "close_date"))
    _check_links(conn, data)

    values = current | data
    _check_lost_reason(data, values["stage"])
    if "probability" in data and data["probability"] is None:
        values["probability"] = current["probability"]
    probability_sent = data.get("probability") is not None
    changed = apply_stage_rules(values, current["stage"], probability_sent)

    if changed:
        # P8: a stage change outside the board puts the deal at the top of its new column.
        values["position"] = 0
    columns = {
        k: values[k]
        for k in (
            "name",
            "organization_id",
            "main_contact_id",
            "stage",
            "value_cents",
            "probability",
            "close_date",
            "lost_reason",
            "position",
        )
    }
    if any(columns[k] != current[k] for k in columns):
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(**columns, **people.changed_by(actor))
        )
    if changed:
        renumber(conn, column_ids(conn, current["stage"]))
        renumber(conn, [deal_id, *column_ids(conn, values["stage"], exclude=deal_id)])
    after_stage_set(
        conn, deal_id, current["stage"], values["stage"], values["main_contact_id"], actor
    )
    return get_item(conn, deal_id)


def delete_impact(conn: Connection, deal_id: int) -> dict[str, int]:
    get_row(conn, deals, deal_id, "Deal")
    return {
        "activities": count(conn, activities, activities.c.deal_id == deal_id),
        "stage_changes": count(conn, stage_changes, stage_changes.c.deal_id == deal_id),
    }


def delete_deal(conn: Connection, deal_id: int) -> None:
    current = get_row(conn, deals, deal_id, "Deal")
    conn.execute(
        delete(deals).where(deals.c.id == deal_id)
    )  # activities and stage changes cascade (D6)
    renumber(conn, column_ids(conn, current["stage"]))


def total_count(conn: Connection) -> int:
    return conn.execute(select(func.count()).select_from(deals)).scalar_one()
