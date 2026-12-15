"""Writes the sample data into an empty database (S1, S4)."""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from itertools import pairwise
from typing import Any

from sqlalchemy import Connection, Engine, delete, insert, update

from .. import clock, stages
from ..migrate import upgrade_to_head
from ..schema import activities, contacts, deals, organizations, stage_changes, users
from . import sample_data as data


def _local_moment(day: date, hour: int, minute: int = 0) -> datetime:
    """A local time on `day`, in UTC. Never later than now, so nothing is in the future."""
    moment = datetime.combine(day, time(hour, minute)).astimezone().astimezone(UTC)
    now = clock.now_utc()
    if moment > now:
        # Earlier today instead: a few minutes before now, but not before midnight.
        midnight = datetime.combine(day, time(0, 0)).astimezone().astimezone(UTC)
        moment = max(midnight, now - timedelta(minutes=5 * (24 - hour)))
    return moment


def _people(index: int, created_at: datetime, changed_at: datetime) -> dict[str, Any]:
    """Who added the record and who last changed it (S6). A record changed by someone else
    was changed at `changed_at`, so it shows "Last changed by"."""
    adder = data.added_by(index)
    changer = data.last_changed_by(index)
    return {
        "created_by": adder.id,
        "updated_by": changer.id,
        "created_at": created_at,
        "updated_at": max(created_at, changed_at) if changer != adder else created_at,
    }


def _load_team(conn: Connection) -> None:
    for member in data.SAMPLE_TEAM:
        conn.execute(
            insert(users).values(id=member.id, email=member.email, display_name=member.display_name)
        )


def load(conn: Connection) -> None:
    today = clock.today()

    def ago(days: int) -> date:
        return today - timedelta(days=days)

    _load_team(conn)

    org_ids: dict[str, int] = {}
    for i, o in enumerate(data.ORGANIZATIONS):
        at = _local_moment(ago(o.created_days_ago), 9)
        changed_at = _local_moment(ago(o.created_days_ago // 2), 11)
        org_ids[o.key] = conn.execute(
            insert(organizations)
            .values(
                name=o.name,
                website=o.website,
                industry=o.industry,
                notes=o.notes,
                **_people(i, at, changed_at),
            )
            .returning(organizations.c.id)
        ).scalar_one()

    contact_ids: dict[str, int] = {}
    for i, p in enumerate(data.CONTACTS):
        at = _local_moment(ago(p.created_days_ago), 10)
        changed_at = _local_moment(ago(p.created_days_ago // 2), 14)
        contact_ids[p.key] = conn.execute(
            insert(contacts)
            .values(
                first_name=p.first_name,
                last_name=p.last_name,
                email=p.email,
                phone=p.phone,
                job_title=p.job_title,
                organization_id=org_ids.get(p.org) if p.org else None,
                status=p.status,
                **_people(i, at, changed_at),
            )
            .returning(contacts.c.id)
        ).scalar_one()

    deal_ids: dict[str, int] = {}
    positions: dict[str, int] = {}
    for i, d in enumerate(data.DEALS):
        steps = d.steps
        stage = d.stage
        created_at = _local_moment(ago(steps[0][1]), 9)
        last_at = _local_moment(ago(steps[-1][1]), 15) if len(steps) > 1 else created_at
        people = _people(i, created_at, _local_moment(ago(steps[-1][1] // 2), 15))
        people["updated_at"] = max(people["updated_at"], last_at)
        if stages.is_open(stage):
            close_date = today + timedelta(days=d.close_in_days or 30)
        else:
            close_date = ago(steps[-1][1])  # the day it closed (D9)
        position = positions.get(stage, 0)
        positions[stage] = position + 1
        deal_ids[d.key] = conn.execute(
            insert(deals)
            .values(
                name=d.name,
                organization_id=org_ids[d.org],
                main_contact_id=contact_ids[d.contact] if d.contact else None,
                stage=stage,
                value_cents=d.value * 100,
                probability=stages.probability_for(stage),
                close_date=close_date,
                lost_reason=d.lost_reason if stage == stages.LOST else None,
                position=position,
                **people,
            )
            .returning(deals.c.id)
        ).scalar_one()
        for (from_stage, _), (to_stage, days) in pairwise(steps):
            at = _local_moment(ago(days), 15)
            conn.execute(
                insert(stage_changes).values(
                    deal_id=deal_ids[d.key],
                    from_stage=from_stage,
                    to_stage=to_stage,
                    changed_at=at,
                    created_at=at,
                    updated_at=at,
                )
            )
        # D10: a Won deal's main contact is a customer.
        if stage == stages.WON and d.contact:
            conn.execute(
                update(contacts)
                .where(contacts.c.id == contact_ids[d.contact])
                .values(status="customer")
            )

    for i, a in enumerate(data.ACTIVITIES):
        kind, key = a.on.split(":")
        at = _local_moment(ago(a.days_ago), a.hour, (i * 7) % 60)
        follow_up = (
            today + timedelta(days=a.follow_up_in_days) if a.follow_up_in_days is not None else None
        )
        conn.execute(
            insert(activities).values(
                type=a.type,
                contact_id=contact_ids[key] if kind == "contact" else None,
                deal_id=deal_ids[key] if kind == "deal" else None,
                description=a.description,
                occurred_at=at,
                follow_up_date=follow_up,
                follow_up_done=a.done and follow_up is not None,
                **_people(i, at, _local_moment(ago(max(a.days_ago - 1, 0)), a.hour)),
            )
        )


def clear(conn: Connection) -> None:
    """Drop every record, children first. Of the people, only the sample team goes (S1)."""
    for table in (activities, stage_changes, deals, contacts, organizations):
        conn.execute(delete(table))
    conn.execute(delete(users).where(users.c.id.in_([m.id for m in data.SAMPLE_TEAM])))


def seed_if_available(engine: Engine) -> None:
    """Fill a new database with the sample data (S1)."""
    with engine.begin() as conn:
        load(conn)


def reset(engine: Engine) -> None:
    """Drop every row, rerun the migrations and load the sample data, in one go."""
    upgrade_to_head(engine)
    with engine.begin() as conn:
        clear(conn)
        load(conn)
