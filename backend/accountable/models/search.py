"""The top bar's search (F2-F4): the query and the grouped results."""

from __future__ import annotations

from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

from .deals import StageKey

MAX_QUERY_LENGTH = 100

SearchText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_QUERY_LENGTH)
]


class SearchParams(BaseModel):
    model_config = ConfigDict(extra="forbid")

    q: SearchText


class OrganizationHit(BaseModel):
    id: int
    name: str
    industry: str | None


class ContactHit(BaseModel):
    id: int
    name: str
    organization_name: str | None


class DealHit(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: StageKey


class SearchResults(BaseModel):
    organizations: list[OrganizationHit]
    contacts: list[ContactHit]
    deals: list[DealHit]
