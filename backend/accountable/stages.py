"""The one list of stages, contact statuses and activity types."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Stage:
    key: str
    label: str
    order: int
    probability: int
    is_open: bool


STAGES: tuple[Stage, ...] = (
    Stage("new", "New", 0, 10, True),
    Stage("qualified", "Qualified", 1, 25, True),
    Stage("proposal", "Proposal", 2, 50, True),
    Stage("negotiation", "Negotiation", 3, 75, True),
    Stage("won", "Won", 4, 100, False),
    Stage("lost", "Lost", 5, 0, False),
)

BY_KEY = {s.key: s for s in STAGES}
STAGE_KEYS = tuple(s.key for s in STAGES)
OPEN_STAGES = tuple(s.key for s in STAGES if s.is_open)
CLOSED_STAGES = tuple(s.key for s in STAGES if not s.is_open)
WON = "won"
LOST = "lost"
# The funnel's steps: New to Won (H5).
FUNNEL_STAGES = OPEN_STAGES + (WON,)


def probability_for(stage: str) -> int:
    return BY_KEY[stage].probability


def is_open(stage: str) -> bool:
    return BY_KEY[stage].is_open


def label(stage: str) -> str:
    return BY_KEY[stage].label


CONTACT_STATUSES: tuple[tuple[str, str], ...] = (
    ("lead", "Lead"),
    ("qualified", "Qualified"),
    ("customer", "Customer"),
)
CONTACT_STATUS_KEYS = tuple(k for k, _ in CONTACT_STATUSES)
DEFAULT_CONTACT_STATUS = "lead"

ACTIVITY_TYPES: tuple[tuple[str, str], ...] = (
    ("note", "Note"),
    ("call", "Call"),
    ("email", "Email"),
)
ACTIVITY_TYPE_KEYS = tuple(k for k, _ in ACTIVITY_TYPES)

LOST_REASON_MAX = 200
