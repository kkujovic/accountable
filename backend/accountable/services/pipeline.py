"""The board (P1, P5) and moving a card (P3, P4)."""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, update

from .. import stages
from ..auth import Person
from ..schema import deals
from . import deals as deal_service
from . import people
from .common import get_row


def totals(deal_list: list[dict[str, Any]]) -> dict[str, int]:
    return {
        "count": len(deal_list),
        "value_cents": sum(d["value_cents"] for d in deal_list),
        "expected_cents": sum(d["expected_cents"] for d in deal_list),
    }


def get_board(conn: Connection) -> dict[str, Any]:
    all_deals = deal_service.list_deals(conn)  # already in position order
    columns = []
    for stage in stages.STAGES:
        column_deals = [d for d in all_deals if d["stage"] == stage.key]
        columns.append(
            {
                "stage": stage.key,
                "label": stage.label,
                "is_open": stage.is_open,
                "deals": column_deals,
                **totals(column_deals),
            }
        )
    open_deals = [d for d in all_deals if stages.is_open(d["stage"])]
    return {"columns": columns, "totals": totals(open_deals)}


def move_deal(
    conn: Connection, deal_id: int, stage: str, index: int, actor: Person
) -> dict[str, Any]:
    """Put the deal at place `index` of `stage`'s column.

    `index` counts the target column after the deal has been taken out of its old place,
    and is clamped to the column's length. Both columns are renumbered 0..n-1 here, inside
    the request's one transaction. The moved deal is changed by `actor`; the cards renumbered
    around it are not (U7, P3).
    """
    current = get_row(conn, deals, deal_id, "Deal")
    old_stage = current["stage"]

    target = deal_service.column_ids(conn, stage, exclude=deal_id)
    index = max(0, min(index, len(target)))
    target.insert(index, deal_id)

    if stage != old_stage:
        values = dict(current, stage=stage)
        deal_service.apply_stage_rules(values, old_stage, probability_sent=False)
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(
                stage=stage,
                probability=values["probability"],
                close_date=values["close_date"],
                lost_reason=values["lost_reason"],
                **people.changed_by(actor),
            )
        )
        deal_service.renumber(conn, deal_service.column_ids(conn, old_stage))
    elif index != current["position"]:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**people.changed_by(actor)))
    deal_service.renumber(conn, target)
    deal_service.after_stage_set(conn, deal_id, old_stage, stage, current["main_contact_id"], actor)
    return deal_service.get_item(conn, deal_id)
