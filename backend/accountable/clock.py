"""The one source of "now" and "today" (Concern 15).

Today and month boundaries are the computer's local date. Times are UTC.
Tests freeze the clock with `freeze()`.
"""

from __future__ import annotations

from datetime import UTC, date, datetime

_frozen: datetime | None = None


def now_utc() -> datetime:
    if _frozen is not None:
        return _frozen
    return datetime.now(UTC)


def today() -> date:
    return to_local(now_utc()).date()


def to_local(moment: datetime) -> datetime:
    """A UTC time in the computer's local time zone."""
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment.astimezone()


def freeze(moment: datetime | None) -> None:
    """Freeze the clock. A naive datetime is read as local time. None unfreezes."""
    global _frozen
    if moment is None:
        _frozen = None
        return
    if moment.tzinfo is None:
        moment = moment.astimezone()  # local time
    _frozen = moment.astimezone(UTC)
