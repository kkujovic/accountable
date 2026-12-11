from __future__ import annotations

from pydantic import BaseModel

from .deals import DealListItem, StageKey


class Totals(BaseModel):
    count: int
    value_cents: int
    expected_cents: int


class PipelineColumn(Totals):
    stage: StageKey
    label: str
    is_open: bool
    deals: list[DealListItem]


class PipelineOut(BaseModel):
    columns: list[PipelineColumn]
    totals: Totals  # open stages only (P5)
