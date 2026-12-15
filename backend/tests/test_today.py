"""Today comes from the browser's local date, sent with every request (Concern 15)."""

from datetime import date, datetime

import pytest
from conftest import ok

SERVER_TODAY = "2026-12-11"  # conftest freezes the clock here
TOMORROW = {"X-Local-Date": "2026-12-12"}


def test_a_deal_closing_today_on_the_server_is_late_where_it_is_already_tomorrow(client, make):
    deal = make.deal(close_date=SERVER_TODAY)
    assert ok(client.get(f"/api/deals/{deal['id']}"))["is_late"] is False
    seen_tomorrow = ok(client.get(f"/api/deals/{deal['id']}", headers=TOMORROW))
    assert seen_tomorrow["is_late"] is True
    assert seen_tomorrow["days_late"] == 1


def test_follow_ups_due_follow_the_local_date(client, make):
    contact = make.contact()
    make.activity(contact_id=contact["id"], follow_up_date="2026-12-19")  # server today + 8
    assert ok(client.get("/api/dashboard"))["follow_ups"] == []
    due = ok(client.get("/api/dashboard", headers=TOMORROW))["follow_ups"]
    assert [f["days_from_today"] for f in due] == [7]


def test_the_dashboard_months_follow_the_local_date(client, clock):
    clock.set(datetime(2026, 11, 30, 12))
    server_months = ok(client.get("/api/dashboard"))["months"]
    local = ok(client.get("/api/dashboard", headers={"X-Local-Date": "2026-12-01"}))
    assert server_months[-1]["month"] == "2026-11"
    assert local["months"][-1]["month"] == "2026-12"
    assert local["today"] == "2026-12-01"


def test_a_deal_won_today_closes_on_the_local_date(client, make):
    deal = make.deal()
    won = ok(client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"}, headers=TOMORROW))
    assert won["close_date"] == "2026-12-12"


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"X-Local-Date": ""},
        {"X-Local-Date": "not a date"},
        {"X-Local-Date": "2026-13-01"},
        {"X-Local-Date": "2026-12-13"},  # two days ahead
        {"X-Local-Date": "2026-12-09"},  # two days behind
    ],
)
def test_without_a_usable_local_date_today_is_the_servers(client, headers):
    assert ok(client.get("/api/dashboard", headers=headers))["today"] == SERVER_TODAY


def test_a_local_date_lasts_only_for_its_request(client):
    ok(client.get("/api/dashboard", headers=TOMORROW))
    assert ok(client.get("/api/dashboard"))["today"] == date.fromisoformat(SERVER_TODAY).isoformat()
