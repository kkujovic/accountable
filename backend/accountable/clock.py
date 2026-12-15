"""The one source of "now" and "today" (Concern 15).

Today and month boundaries are the local date of the browser making the request, which it
sends as `X-Local-Date` (see `local_date.py`). Without one, or with one more than a day from
the server's own local date, today is the server's date. Times are UTC.
Tests freeze the clock with `freeze()`.
"""

from __future__ import annotations

from contextvars import ContextVar, Token
from datetime import UTC, date, datetime

# A browser's date can be a day either side of the server's, across the time zones.
MAX_REQUEST_DATE_OFFSET_DAYS = 1

_frozen: datetime | None = None
_request_date: ContextVar[date | None] = ContextVar("request_date", default=None)


def now_utc() -> datetime:
    if _frozen is not None:
        return _frozen
    return datetime.now(UTC)


def server_today() -> date:
    return to_local(now_utc()).date()


def today() -> date:
    server_date = server_today()
    requested = _request_date.get()
    if requested is None:
        return server_date
    if abs((requested - server_date).days) > MAX_REQUEST_DATE_OFFSET_DAYS:
        return server_date
    return requested


def set_request_date(day: date | None) -> Token:
    """Use `day` as today for the current request. Undo with `reset_request_date`."""
    return _request_date.set(day)


def reset_request_date(token: Token) -> None:
    _request_date.reset(token)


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
