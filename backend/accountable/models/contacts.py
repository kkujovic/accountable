from __future__ import annotations

import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel

from .common import ApiModel, OptionalText, RequiredText
from .people import PersonOut

Status = Literal["lead", "qualified", "customer"]
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _email(value: str | None) -> str | None:
    if value is not None and not _EMAIL.match(value):
        raise ValueError("Enter a valid email address")
    return value


Email = Annotated[OptionalText, AfterValidator(_email)]


class ContactIn(ApiModel):
    first_name: RequiredText
    last_name: RequiredText
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(ApiModel):
    first_name: RequiredText | None = None
    last_name: RequiredText | None = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: int | None = None
    status: Status | None = None


class ContactOut(BaseModel):
    id: int
    first_name: str
    last_name: str
    full_name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    status: Status
    created_at: datetime
    updated_at: datetime
    created_by: PersonOut | None
    updated_by: PersonOut | None


class ContactListItem(ContactOut):
    organization_name: str | None


class ContactDetail(ContactListItem):
    organization: OrganizationOut | None
    deals: list[DealListItem]


class StatusCounts(BaseModel):
    all: int
    lead: int
    qualified: int
    customer: int


class ContactDeleteImpact(BaseModel):
    activities: int
    deals: int


from .deals import DealListItem
from .organizations import OrganizationOut

ContactDetail.model_rebuild()
