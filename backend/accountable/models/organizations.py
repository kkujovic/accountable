from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel

from .common import ApiModel, OptionalText, RequiredText
from .people import PersonOut


class OrganizationIn(ApiModel):
    name: RequiredText
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationPatch(ApiModel):
    name: RequiredText | None = None
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    created_by: PersonOut | None
    updated_by: PersonOut | None


class OrganizationListItem(OrganizationOut):
    contact_count: int
    open_deal_count: int
    open_value_cents: int


class OrganizationDetail(OrganizationListItem):
    contacts: list[ContactListItem]
    deals: list[DealListItem]


class OrganizationDeleteImpact(BaseModel):
    contacts: int
    deals: int


from .contacts import ContactListItem
from .deals import DealListItem

OrganizationDetail.model_rebuild()
