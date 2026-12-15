from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel

from .people import PersonOut
from .timeline import TimelineEntry


class Month(BaseModel):
    month: str  # YYYY-MM
    revenue_won_cents: int
    deals_won: int
    deals_lost: int
    win_rate_pct: int | None
    is_current: bool


class Headline(BaseModel):
    revenue_won_this_month_cents: int
    deals_won_this_month: int
    revenue_won_last_month_cents: int
    change_vs_last_month_pct: int | None  # None when last month had no revenue
    open_value_cents: int
    open_expected_cents: int
    open_deal_count: int
    late_deal_count: int
    win_rate_pct: int | None  # None when nothing was won or lost in 6 months
    won_count: int
    lost_count: int


class StageFigure(BaseModel):
    stage: str
    label: str
    count: int
    value_cents: int
    expected_cents: int


class FunnelStep(BaseModel):
    stage: str
    label: str
    count: int
    value_cents: int
    kept_pct: int | None  # share kept from the step before; None for the first step


class FollowUp(BaseModel):
    activity_id: int
    type: Literal["note", "call", "email"]
    description: str
    follow_up_date: date
    days_from_today: int  # negative when overdue
    is_overdue: bool
    is_today: bool
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    created_by: PersonOut | None
    updated_by: PersonOut | None


class DashboardOut(BaseModel):
    today: date
    headline: Headline
    months: list[Month]
    pipeline: list[StageFigure]
    funnel: list[FunnelStep]
    funnel_won_pct: int | None
    recent_activity: list[TimelineEntry]
    follow_ups: list[FollowUp]
