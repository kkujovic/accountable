"""The tables (spec, Data model). Migrations in backend/migrations must match."""

from __future__ import annotations

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    Table,
    Text,
    false,
)

from . import clock
from .db import UTCDateTime
from .stages import ACTIVITY_TYPE_KEYS, CONTACT_STATUS_KEYS, LOST_REASON_MAX, STAGE_KEYS

metadata = MetaData(
    naming_convention={
        "ix": "ix_%(table_name)s_%(column_0_N_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "pk": "pk_%(table_name)s",
    }
)


def _in(column: str, values: tuple[str, ...]) -> str:
    quoted = ", ".join(f"'{v}'" for v in values)
    return f"{column} IN ({quoted})"


def _people() -> list[Column]:
    """Who added the record and who last changed it (U7). Null on rows older than sign-in."""
    return [
        Column(name, Text, ForeignKey("users.id", ondelete="SET NULL"), index=True)
        for name in ("created_by", "updated_by")
    ]


def _timestamps() -> list[Column]:
    return [
        Column("created_at", UTCDateTime(), nullable=False, default=clock.now_utc),
        Column(
            "updated_at",
            UTCDateTime(),
            nullable=False,
            default=clock.now_utc,
            onupdate=clock.now_utc,
        ),
    ]


users = Table(
    "users",
    metadata,
    # The person's Supabase user id (a UUID). Rows are kept from the token (U11, Concern 18).
    Column("id", Text, primary_key=True),
    Column("email", Text, nullable=False),
    Column("display_name", Text),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column("website", Text),
    Column("industry", Text),
    Column("notes", Text),
    *_people(),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("first_name", Text, nullable=False),
    Column("last_name", Text, nullable=False),
    Column("email", Text),
    Column("phone", Text),
    Column("job_title", Text),
    Column(
        "organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL"), index=True
    ),
    Column("status", Text, nullable=False, server_default="lead"),
    *_people(),
    *_timestamps(),
    CheckConstraint(_in("status", CONTACT_STATUS_KEYS), name="status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", Text, nullable=False),
    Column(
        "organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL"), index=True
    ),
    Column("main_contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", Text, nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("lost_reason", Text),
    Column("position", Integer, nullable=False, server_default="0"),
    *_people(),
    *_timestamps(),
    CheckConstraint(_in("stage", STAGE_KEYS), name="stage"),
    CheckConstraint("value_cents >= 0", name="value_cents"),
    CheckConstraint("probability >= 0 AND probability <= 100", name="probability"),
    CheckConstraint(
        f"lost_reason IS NULL OR length(lost_reason) <= {LOST_REASON_MAX}", name="lost_reason"
    ),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", Text, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", UTCDateTime(), nullable=False, index=True),
    Column("follow_up_date", Date, index=True),
    Column("follow_up_done", Boolean, nullable=False, server_default=false()),
    *_people(),
    *_timestamps(),
    CheckConstraint(_in("type", ACTIVITY_TYPE_KEYS), name="type"),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="one_parent"),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    Column(
        "deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), nullable=False, index=True
    ),
    Column("from_stage", Text, nullable=False),
    Column("to_stage", Text, nullable=False),
    Column("changed_at", UTCDateTime(), nullable=False),
    *_timestamps(),
    CheckConstraint(_in("from_stage", STAGE_KEYS), name="from_stage"),
    CheckConstraint(_in("to_stage", STAGE_KEYS), name="to_stage"),
)
