"""Reads the browser's local date from `X-Local-Date` and makes it today for the request
(Concern 15). A missing or malformed date is ignored, and `clock.today()` uses the server's."""

from __future__ import annotations

from datetime import date

from starlette.types import ASGIApp, Receive, Scope, Send

from . import clock

HEADER = b"x-local-date"


def _parse(raw: bytes | None) -> date | None:
    if raw is None:
        return None
    try:
        return date.fromisoformat(raw.decode("ascii"))
    except (UnicodeDecodeError, ValueError):
        return None


class LocalDateMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope["headers"])
        token = clock.set_request_date(_parse(headers.get(HEADER)))
        try:
            await self.app(scope, receive, send)
        finally:
            clock.reset_request_date(token)
