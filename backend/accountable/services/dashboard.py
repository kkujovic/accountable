"""Every dashboard figure (H1-H7). One function per figure, reused wherever it shows."""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any, TypedDict

from sqlalchemy import Connection, select

from .. import clock, stages
from ..schema import activities, contacts, deals, stage_changes
from . import deals as deal_service
from . import people
from . import pipeline as pipeline_service
from . import timeline as timeline_service
from .common import full_name

MONTHS = 6
FOLLOW_UP_DAYS = 7


class MonthFigures(TypedDict):
    month: str
    revenue_won_cents: int
    deals_won: int
    deals_lost: int
    win_rate_pct: int | None
    is_current: bool


class FunnelFigures(TypedDict):
    stage: str
    label: str
    count: int
    value_cents: int
    kept_pct: int | None


# ---------------------------------------------------------------- months


def month_key(day: date) -> str:
    return f"{day.year:04d}-{day.month:02d}"


def last_months(today: date, n: int = MONTHS) -> list[date]:
    """The first day of each of the last n months, oldest first, the current month included."""
    out = []
    year, month = today.year, today.month
    for _ in range(n):
        out.append(date(year, month, 1))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(out))


def window_start(today: date) -> date:
    return last_months(today)[0]


def pct(part: int, whole: int) -> int | None:
    return round(part * 100 / whole) if whole else None


def _closed_deals(conn: Connection, since: date) -> list[dict[str, Any]]:
    q = select(deals.c.stage, deals.c.value_cents, deals.c.close_date).where(
        deals.c.stage.in_(stages.CLOSED_STAGES), deals.c.close_date >= since
    )
    return [dict(r) for r in conn.execute(q).mappings()]


def months(conn: Connection, today: date) -> list[MonthFigures]:
    """Revenue won and deals won per month, by close date (H2, H3)."""
    starts = last_months(today)
    rows = {
        month_key(s): MonthFigures(
            month=month_key(s),
            revenue_won_cents=0,
            deals_won=0,
            deals_lost=0,
            win_rate_pct=None,
            is_current=s == starts[-1],
        )
        for s in starts
    }
    for d in _closed_deals(conn, starts[0]):
        if d["close_date"] > today:
            continue
        row = rows.get(month_key(d["close_date"]))
        if row is None:
            continue
        if d["stage"] == stages.WON:
            row["revenue_won_cents"] += d["value_cents"]
            row["deals_won"] += 1
        else:
            row["deals_lost"] += 1
    out = list(rows.values())
    for row in out:
        row["win_rate_pct"] = pct(row["deals_won"], row["deals_won"] + row["deals_lost"])
    return out


# ---------------------------------------------------------------- headline


def headline(
    conn: Connection, month_rows: list[MonthFigures], pipeline: list[dict[str, Any]]
) -> dict[str, Any]:
    this_month, last_month = month_rows[-1], month_rows[-2]
    won = sum(m["deals_won"] for m in month_rows)
    lost = sum(m["deals_lost"] for m in month_rows)
    return {
        "revenue_won_this_month_cents": this_month["revenue_won_cents"],
        "deals_won_this_month": this_month["deals_won"],
        "revenue_won_last_month_cents": last_month["revenue_won_cents"],
        "change_vs_last_month_pct": (
            round(
                (this_month["revenue_won_cents"] - last_month["revenue_won_cents"])
                * 100
                / last_month["revenue_won_cents"]
            )
            if last_month["revenue_won_cents"]
            else None
        ),
        "open_value_cents": sum(s["value_cents"] for s in pipeline),
        "open_expected_cents": sum(s["expected_cents"] for s in pipeline),
        "open_deal_count": sum(s["count"] for s in pipeline),
        "late_deal_count": deal_service.late_count(conn),
        "win_rate_pct": pct(won, won + lost),
        "won_count": won,
        "lost_count": lost,
    }


# ---------------------------------------------------------------- pipeline (H4)


def pipeline_by_stage(conn: Connection) -> list[dict[str, Any]]:
    board = pipeline_service.get_board(conn)
    return [
        {
            "stage": c["stage"],
            "label": c["label"],
            "count": c["count"],
            "value_cents": c["value_cents"],
            "expected_cents": c["expected_cents"],
        }
        for c in board["columns"]
        if c["is_open"]
    ]


# ---------------------------------------------------------------- funnel (H5, Concern 5)


def funnel(conn: Connection, today: date) -> list[FunnelFigures]:
    """Value reaching each stage from New to Won, cumulatively.

    A deal counts in every stage up to the furthest it has reached. A lost deal counts up
    to the furthest stage it reached before Lost, from its stage history. Only deals
    created in the last 6 months count.
    """
    start = window_start(today)
    order = {s.key: s.order for s in stages.STAGES}
    created = [
        dict(r)
        for r in conn.execute(
            select(deals.c.id, deals.c.stage, deals.c.value_cents, deals.c.created_at)
        ).mappings()
        if clock.to_local(r["created_at"]).date() >= start
    ]
    history: dict[int, set[str]] = {}
    for deal_id, from_stage, to_stage in conn.execute(
        select(stage_changes.c.deal_id, stage_changes.c.from_stage, stage_changes.c.to_stage)
    ):
        history.setdefault(deal_id, set()).update((from_stage, to_stage))

    steps = [
        FunnelFigures(stage=key, label=stages.label(key), count=0, value_cents=0, kept_pct=None)
        for key in stages.FUNNEL_STAGES
    ]
    for d in created:
        reached = (history.get(d["id"], set()) | {d["stage"]}) - {stages.LOST}
        furthest = max((order[s] for s in reached), default=0)
        for step in steps:
            if order[step["stage"]] <= furthest:
                step["count"] += 1
                step["value_cents"] += d["value_cents"]
    for i, step in enumerate(steps):
        step["kept_pct"] = pct(step["value_cents"], steps[i - 1]["value_cents"]) if i else None
    return steps


# ---------------------------------------------------------------- follow-ups (H7)


def follow_ups(conn: Connection, today: date) -> list[dict[str, Any]]:
    """Not done, and overdue or due within the next 7 days (today included). Soonest first."""
    q = (
        select(
            activities, contacts.c.first_name, contacts.c.last_name, deals.c.name.label("deal_name")
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.follow_up_done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS),
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    out = []
    for r in conn.execute(q).mappings():
        days = (r["follow_up_date"] - today).days
        out.append(
            {
                "activity_id": r["id"],
                "type": r["type"],
                "description": r["description"],
                "follow_up_date": r["follow_up_date"],
                "days_from_today": days,
                "is_overdue": days < 0,
                "is_today": days == 0,
                "contact_id": r["contact_id"],
                "contact_name": full_name(r["first_name"], r["last_name"]),
                "deal_id": r["deal_id"],
                "deal_name": r["deal_name"],
                "created_by": r["created_by"],
                "updated_by": r["updated_by"],
            }
        )
    return people.attach(conn, out)


# ---------------------------------------------------------------- all of it


def get_dashboard(conn: Connection) -> dict[str, Any]:
    today = clock.today()
    month_rows = months(conn, today)
    pipeline = pipeline_by_stage(conn)
    steps = funnel(conn, today)
    return {
        "today": today,
        "headline": headline(conn, month_rows, pipeline),
        "months": month_rows,
        "pipeline": pipeline,
        "funnel": steps,
        "funnel_won_pct": pct(steps[-1]["value_cents"], steps[0]["value_cents"]),
        "recent_activity": timeline_service.recent(conn, 10),
        "follow_ups": follow_ups(conn, today),
    }
