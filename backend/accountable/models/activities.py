from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel

from .common import ApiModel, RequiredText
from .people import PersonOut

ActivityType = Literal["note", "call", "email"]


class ActivityIn(ApiModel):
    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: RequiredText
    occurred_at: datetime
    follow_up_date: date | None = None
    follow_up_done: bool = False


class ActivityPatch(ApiModel):
    type: ActivityType | None = None
    description: RequiredText | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None


class ActivityOut(BaseModel):
    id: int
    type: ActivityType
    contact_id: int | None
    deal_id: int | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    follow_up_done: bool
    created_at: datetime
    updated_at: datetime
    created_by: PersonOut | None
    updated_by: PersonOut | None
