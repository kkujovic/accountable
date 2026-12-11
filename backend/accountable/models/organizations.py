from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel

from .common import ApiModel, OptionalText, RequiredText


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


class OrganizationListItem(OrganizationOut):
    contact_count: int
    open_deal_count: int
    open_value_cents: int


class OrganizationDetail(OrganizationListItem):
    contacts: list["ContactListItem"]
    deals: list["DealListItem"]


class OrganizationDeleteImpact(BaseModel):
    contacts: int
    deals: int


from .contacts import ContactListItem  # noqa: E402
from .deals import DealListItem  # noqa: E402

OrganizationDetail.model_rebuild()
