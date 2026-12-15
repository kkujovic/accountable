from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

from .people import PersonOut


class TimelineEntry(BaseModel):
    """One line of a timeline or of the dashboard's recent activity (A4, H6)."""

    kind: Literal["activity", "stage_change"]
    id: int
    at: datetime
    # Activities
    type: Literal["note", "call", "email"] | None = None
    description: str | None = None
    follow_up_date: date | None = None
    follow_up_done: bool = False
    # Who logged the activity and who last changed it (U8). None for stage changes.
    created_by: PersonOut | None = None
    updated_by: PersonOut | None = None
    # Stage changes
    from_stage: str | None = None
    to_stage: str | None = None
    # The record it's on
    contact_id: int | None = None
    contact_name: str | None = None
    deal_id: int | None = None
    deal_name: str | None = None
    organization_name: str | None = None
    # True when it came from another record than the one whose timeline this is
    # ("on deal Acme renewal").
    from_other_record: bool = False
