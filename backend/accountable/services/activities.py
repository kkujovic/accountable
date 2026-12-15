"""Activities: CRUD with the A1 checks."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import Connection, delete, insert, update

from .. import clock
from ..auth import Person
from ..models.activities import ActivityIn, ActivityPatch
from ..models.common import field_error
from ..schema import activities, contacts, deals
from . import people
from .common import get_row, reject_null, require_exists

# An activity may be stamped up to a minute ahead of the server clock, for clock drift.
FUTURE_ALLOWANCE = timedelta(minutes=1)


def _as_utc(moment: datetime) -> datetime:
    return moment.replace(tzinfo=UTC) if moment.tzinfo is None else moment.astimezone(UTC)


def _check(values: dict[str, Any]) -> None:
    if values["occurred_at"] > clock.now_utc() + FUTURE_ALLOWANCE:
        raise field_error("occurred_at", "This can't be in the future")
    if values["follow_up_date"] is None:
        values["follow_up_done"] = False  # clearing the follow-up date clears done


def get_activity(conn: Connection, activity_id: int) -> dict[str, Any]:
    return people.attach_one(conn, get_row(conn, activities, activity_id, "Activity"))


def create_activity(conn: Connection, body: ActivityIn, actor: Person) -> dict[str, Any]:
    values = body.model_dump()
    if (values["contact_id"] is None) == (values["deal_id"] is None):
        raise field_error("contact_id", "An activity belongs to exactly one contact or deal")
    require_exists(conn, contacts, values["contact_id"], "contact_id", "Contact")
    require_exists(conn, deals, values["deal_id"], "deal_id", "Deal")
    values["occurred_at"] = _as_utc(values["occurred_at"])
    if values["follow_up_done"] and values["follow_up_date"] is None:
        raise field_error("follow_up_done", "Only a follow-up can be marked done")
    _check(values)
    activity_id = conn.execute(
        insert(activities).values(**values, **people.added_by(actor)).returning(activities.c.id)
    ).scalar_one()
    return get_activity(conn, activity_id)


def update_activity(
    conn: Connection, activity_id: int, body: ActivityPatch, actor: Person
) -> dict[str, Any]:
    current = get_activity(conn, activity_id)
    data = body.model_dump(include=body.model_fields_set)
    reject_null(data, ("type", "description", "occurred_at", "follow_up_done"))
    if "occurred_at" in data:
        data["occurred_at"] = _as_utc(data["occurred_at"])
    values = {**current, **data}
    if data.get("follow_up_done") and values["follow_up_date"] is None:
        raise field_error("follow_up_done", "Only a follow-up can be marked done")
    _check(values)
    changes = {
        k: values[k]
        for k in ("type", "description", "occurred_at", "follow_up_date", "follow_up_done")
    }
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(**changes, **people.changed_by(actor))
    )
    return get_activity(conn, activity_id)


def delete_activity(conn: Connection, activity_id: int) -> None:
    get_activity(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
