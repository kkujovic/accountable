"""Sidebar counts and the Today card."""

from __future__ import annotations

from sqlalchemy import Connection

from .. import clock
from ..schema import contacts, deals, organizations
from . import dashboard as dashboard_service
from . import deals as deal_service
from .common import count


def get_summary(conn: Connection) -> dict[str, int]:
    today = clock.today()
    due = dashboard_service.follow_ups(conn, today)
    return {
        "organizations": count(conn, organizations),
        "contacts": count(conn, contacts),
        "deals": count(conn, deals),
        "open_deals": count(conn, deals, deal_service.open_deals_where()),
        "follow_ups_overdue": sum(1 for f in due if f["is_overdue"]),
        "follow_ups_due_today": sum(1 for f in due if f["is_today"]),
        "late_deals": deal_service.late_count(conn),
    }
