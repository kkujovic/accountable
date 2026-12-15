from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, Field

from ..stages import LOST_REASON_MAX
from .common import ApiModel, Cents, Probability, RequiredText, _blank_to_none
from .people import PersonOut

StageKey = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
# The length limit sits on the text alone: applied to the whole `str | None`, it fails on null.
LostReason = Annotated[
    Annotated[str, Field(max_length=LOST_REASON_MAX)] | None, BeforeValidator(_blank_to_none)
]


class DealIn(ApiModel):
    name: RequiredText
    organization_id: int
    main_contact_id: int | None = None
    stage: StageKey = "new"
    value_cents: Cents
    probability: Probability | None = None
    close_date: date
    lost_reason: LostReason = None


class DealPatch(ApiModel):
    name: RequiredText | None = None
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: StageKey | None = None
    value_cents: Cents | None = None
    probability: Probability | None = None
    close_date: date | None = None
    lost_reason: LostReason = None


class DealMove(ApiModel):
    stage: StageKey
    index: Annotated[int, Field(ge=0)]


class DealListItem(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    main_contact_id: int | None
    main_contact_name: str | None
    stage: StageKey
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date
    lost_reason: str | None
    position: int
    is_late: bool
    days_late: int
    created_at: datetime
    updated_at: datetime
    created_by: PersonOut | None
    updated_by: PersonOut | None


class DealDetail(DealListItem):
    organization: OrganizationOut | None
    main_contact: ContactOut | None


class DealDeleteImpact(BaseModel):
    activities: int
    stage_changes: int


from .contacts import ContactOut
from .organizations import OrganizationOut

DealDetail.model_rebuild()
