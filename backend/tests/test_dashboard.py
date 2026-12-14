from datetime import date, datetime

import pytest
from accountable import clock as clock_module
from conftest import DEFAULT_NOW, ok


@pytest.fixture
def at_date(clock):
    """Run a step with the clock at another date, then come back."""

    def run(day: date, step):
        saved = clock_module.now_utc()
        clock.set_date(day)
        try:
            return step()
        finally:
            clock_module.freeze(saved)

    return run


@pytest.fixture
def close(make, at_date):
    """Make a deal closed (won or lost) on a given date."""

    def run(day: date, value_cents: int, stage: str = "won", **fields):
        return at_date(day, lambda: make.deal(stage=stage, value_cents=value_cents, **fields))

    return run


def dash(client):
    return ok(client.get("/api/dashboard"))


def test_revenue_this_month_and_last_month(client, close):
    close(date(2026, 12, 2), 100_000_00)
    close(date(2026, 12, 9), 41_500_00)
    close(date(2026, 11, 20), 200_000_00)
    close(date(2026, 12, 3), 50_000_00, stage="lost")
    h = dash(client)["headline"]
    assert h["revenue_won_this_month_cents"] == 141_500_00
    assert h["deals_won_this_month"] == 2
    assert h["revenue_won_last_month_cents"] == 200_000_00
    assert h["change_vs_last_month_pct"] == -29


def test_no_revenue_last_month_has_no_percentage(client, close):
    close(date(2026, 12, 2), 1_00)
    assert dash(client)["headline"]["change_vs_last_month_pct"] is None


def test_open_pipeline_and_expected_revenue(client, make):
    make.deal(stage="new", value_cents=100_00)
    make.deal(stage="proposal", value_cents=1_000_00, probability=40)
    make.deal(stage="won", value_cents=9_999_00)
    body = dash(client)
    h = body["headline"]
    assert (h["open_value_cents"], h["open_expected_cents"], h["open_deal_count"]) == (
        1_100_00,
        410_00,
        2,
    )
    # H4: the pipeline by open stage, which the headline adds up.
    pipe = {p["stage"]: p for p in body["pipeline"]}
    assert list(pipe) == ["new", "qualified", "proposal", "negotiation"]
    assert (
        pipe["proposal"]["count"],
        pipe["proposal"]["value_cents"],
        pipe["proposal"]["expected_cents"],
    ) == (1, 1_000_00, 400_00)
    assert pipe["qualified"]["count"] == 0
    # The same figures as the board.
    assert ok(client.get("/api/pipeline"))["totals"]["value_cents"] == h["open_value_cents"]


def test_win_rate_over_six_months(client, close):
    close(date(2026, 7, 5), 1_00)  # in window (July is the oldest of the 6)
    close(date(2026, 9, 5), 1_00)
    close(date(2026, 10, 5), 1_00)
    close(date(2026, 11, 5), 1_00, stage="lost")
    close(date(2026, 6, 30), 1_00, stage="lost")  # outside the window
    h = dash(client)["headline"]
    assert (h["won_count"], h["lost_count"], h["win_rate_pct"]) == (3, 1, 75)


def test_win_rate_with_nothing_closed(client):
    h = dash(client)["headline"]
    assert (h["won_count"], h["lost_count"], h["win_rate_pct"]) == (0, 0, None)


def test_six_months_oldest_first_with_zeros(client, close):
    close(date(2026, 8, 10), 10_00)
    close(date(2026, 8, 11), 5_00)
    close(date(2026, 12, 1), 7_00)
    months = dash(client)["months"]
    assert [m["month"] for m in months] == [
        "2026-07",
        "2026-08",
        "2026-09",
        "2026-10",
        "2026-11",
        "2026-12",
    ]
    assert [m["revenue_won_cents"] for m in months] == [0, 15_00, 0, 0, 0, 7_00]
    assert [m["deals_won"] for m in months] == [0, 2, 0, 0, 0, 1]
    assert [m["is_current"] for m in months] == [False] * 5 + [True]


@pytest.mark.parametrize(
    "today,expected_first,expected_last",
    [
        (datetime(2026, 3, 1, 0, 30), "2025-10", "2026-03"),
        (datetime(2026, 3, 31, 23, 30), "2025-10", "2026-03"),
        (datetime(2027, 1, 1, 9, 0), "2026-08", "2027-01"),
    ],
)
def test_month_boundaries(client, make, clock, today, expected_first, expected_last):
    clock.set(today)
    make.deal(stage="won", value_cents=3_00)  # closes today
    months = dash(client)["months"]
    assert (months[0]["month"], months[-1]["month"]) == (expected_first, expected_last)
    assert months[-1]["revenue_won_cents"] == 3_00
    assert dash(client)["headline"]["revenue_won_this_month_cents"] == 3_00


def test_funnel_is_cumulative(client, make, clock):
    org = make.org()
    # In Negotiation now: reached New..Negotiation.
    make.deal(organization_id=org["id"], stage="negotiation", value_cents=100_00)
    # Won: reached every step.
    make.deal(organization_id=org["id"], stage="won", value_cents=50_00)
    # New only.
    make.deal(organization_id=org["id"], stage="new", value_cents=10_00)
    # Lost after reaching Proposal: counts up to Proposal.
    lost = make.deal(organization_id=org["id"], stage="qualified", value_cents=1_000_00)
    ok(client.patch(f"/api/deals/{lost['id']}", json={"stage": "proposal"}))
    ok(client.post(f"/api/deals/{lost['id']}/move", json={"stage": "lost", "index": 0}))

    steps = {s["stage"]: s for s in dash(client)["funnel"]}
    assert list(steps) == ["new", "qualified", "proposal", "negotiation", "won"]
    assert steps["new"]["value_cents"] == 1_160_00
    assert steps["qualified"]["value_cents"] == 1_150_00
    assert steps["proposal"]["value_cents"] == 1_150_00
    assert steps["negotiation"]["value_cents"] == 150_00
    assert steps["won"]["value_cents"] == 50_00
    assert steps["new"]["kept_pct"] is None
    assert steps["negotiation"]["kept_pct"] == 13
    assert steps["won"]["kept_pct"] == 33


def test_funnel_counts_only_deals_created_in_the_last_six_months(client, make, at_date):
    at_date(date(2026, 6, 15), lambda: make.deal(stage="won", value_cents=999_00))
    at_date(date(2026, 7, 1), lambda: make.deal(stage="new", value_cents=1_00))
    steps = dash(client)["funnel"]
    assert steps[0]["value_cents"] == 1_00
    assert steps[-1]["value_cents"] == 0


def test_funnel_values_never_grow(client, make):
    for stage in ["new", "qualified", "won", "lost", "negotiation", "proposal", "won"]:
        make.deal(stage=stage, value_cents=123_00)
    values = [s["value_cents"] for s in dash(client)["funnel"]]
    assert values == sorted(values, reverse=True)


def test_recent_activity_is_the_ten_latest(client, make, clock):
    d = make.deal(stage="new")
    for i in range(12):
        clock.set(datetime(2026, 12, 11, 8, i))
        make.activity(deal_id=d["id"], description=f"a{i}")
    clock.set(datetime(2026, 12, 11, 9, 0))
    ok(client.patch(f"/api/deals/{d['id']}", json={"stage": "proposal"}))
    clock.set(DEFAULT_NOW)
    recent = dash(client)["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["kind"] == "stage_change" and recent[0]["from_stage"] == "new"
    assert [e["description"] for e in recent[1:]] == [f"a{i}" for i in range(11, 2, -1)]


def test_follow_ups(client, make, clock):
    c = make.contact(first_name="Sam", last_name="Carter")
    d = make.deal(name="Warehouse module")
    long_overdue = make.activity(
        contact_id=c["id"], description="long overdue", follow_up_date=clock.days(-40)
    )
    today = make.activity(deal_id=d["id"], description="today", follow_up_date=clock.days(0))
    day7 = make.activity(contact_id=c["id"], description="day 7", follow_up_date=clock.days(7))
    make.activity(contact_id=c["id"], description="day 8", follow_up_date=clock.days(8))
    make.activity(
        contact_id=c["id"], description="done", follow_up_date=clock.days(-1), follow_up_done=True
    )
    make.activity(contact_id=c["id"], description="no follow-up")
    overdue = make.activity(deal_id=d["id"], description="overdue", follow_up_date=clock.days(-2))

    fus = dash(client)["follow_ups"]
    assert [f["activity_id"] for f in fus] == [
        long_overdue["id"],
        overdue["id"],
        today["id"],
        day7["id"],
    ]
    by = {f["description"]: f for f in fus}
    assert by["overdue"]["is_overdue"] and by["overdue"]["days_from_today"] == -2
    assert by["overdue"]["deal_name"] == "Warehouse module"
    assert by["today"]["is_today"] and not by["today"]["is_overdue"]
    assert not by["day 7"]["is_overdue"] and by["day 7"]["contact_name"] == "Sam Carter"


def test_marking_a_deal_won_and_adding_a_follow_up_change_the_figures(client, make, clock):
    c = make.contact()
    d = make.deal(stage="negotiation", value_cents=50_000_00, main_contact_id=c["id"])
    before = dash(client)
    ok(client.patch(f"/api/deals/{d['id']}", json={"stage": "won"}))
    make.activity(contact_id=c["id"], description="Kickoff", follow_up_date=clock.days(1))
    after = dash(client)
    assert (
        after["headline"]["revenue_won_this_month_cents"]
        == before["headline"]["revenue_won_this_month_cents"] + 50_000_00
    )
    assert (
        after["headline"]["open_value_cents"] == before["headline"]["open_value_cents"] - 50_000_00
    )
    assert after["months"][-1]["deals_won"] == before["months"][-1]["deals_won"] + 1
    assert [f["description"] for f in after["follow_ups"]] == ["Kickoff"]
    assert (
        after["recent_activity"][0]["to_stage"] == "won"
        or after["recent_activity"][1]["to_stage"] == "won"
    )
