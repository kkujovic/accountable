"""D3, D8-D12 and Concern 6, through create, PATCH and move."""

import pytest
from accountable.schema import stage_changes
from conftest import ok
from sqlalchemy import select


def patch(client, deal, **body):
    return ok(client.patch(f"/api/deals/{deal['id']}", json=body))


def move(client, deal, stage, index=0):
    return ok(client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": index}))


def changes(engine, deal_id):
    with engine.connect() as conn:
        q = (
            select(stage_changes.c.from_stage, stage_changes.c.to_stage)
            .where(stage_changes.c.deal_id == deal_id)
            .order_by(stage_changes.c.id)
        )
        return [tuple(r) for r in conn.execute(q)]


@pytest.mark.parametrize(
    "stage,probability", [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75)]
)
def test_create_takes_the_stage_probability(make, stage, probability):
    assert make.deal(stage=stage)["probability"] == probability


def test_hand_set_probability_kept_until_stage_changes(client, make):
    d = make.deal(stage="proposal", probability=60)
    assert d["probability"] == 60
    d = patch(client, d, name="Renamed", value_cents=5)
    assert d["probability"] == 60
    d = patch(client, d, stage="negotiation")
    assert d["probability"] == 75


def test_stage_and_probability_sent_together_keeps_the_sent_one(client, make):
    d = make.deal(stage="new")
    assert patch(client, d, stage="proposal", probability=40)["probability"] == 40


@pytest.mark.parametrize("stage,expected", [("won", 100), ("lost", 0)])
def test_won_and_lost_force_their_probability(client, make, stage, expected):
    assert make.deal(stage=stage, probability=60)["probability"] == expected
    d = make.deal(stage="proposal")
    assert patch(client, d, stage=stage, probability=60)["probability"] == expected
    # And it stays forced on a later save without a stage change.
    assert patch(client, d, probability=33)["probability"] == expected


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_set_close_date_to_today_by_every_route(client, make, clock, stage):
    far = clock.days(90)
    assert make.deal(stage=stage, close_date=far)["close_date"] == clock.days(0)
    assert patch(client, make.deal(close_date=far), stage=stage, close_date=far)[
        "close_date"
    ] == clock.days(0)
    assert move(client, make.deal(close_date=far), stage)["close_date"] == clock.days(0)


def test_reopening_keeps_the_close_date(client, make, clock):
    d = make.deal(stage="won")
    clock.set_date(clock.today.replace(day=20))
    d = patch(client, d, stage="negotiation")
    assert d["close_date"] == "2026-12-11"
    assert d["probability"] == 75


def test_won_makes_the_main_contact_a_customer(client, make):
    for route in ("create", "patch", "move"):
        c = make.contact(status="lead")
        if route == "create":
            make.deal(stage="won", main_contact_id=c["id"])
        elif route == "patch":
            patch(client, make.deal(main_contact_id=c["id"]), stage="won")
        else:
            move(client, make.deal(main_contact_id=c["id"]), "won")
        assert ok(client.get(f"/api/contacts/{c['id']}"))["status"] == "customer", route


def test_won_with_no_main_contact_does_not_fail(client, make):
    d = make.deal()
    assert patch(client, d, stage="won")["stage"] == "won"


def test_leaving_won_keeps_the_contact_a_customer(client, make):
    c = make.contact()
    d = make.deal(stage="won", main_contact_id=c["id"])
    patch(client, d, stage="proposal")
    assert ok(client.get(f"/api/contacts/{c['id']}"))["status"] == "customer"


def test_lost_reason_kept_on_lost_and_cleared_when_leaving_lost(client, make):
    d = make.deal(stage="lost", lost_reason="Budget frozen")
    assert d["lost_reason"] == "Budget frozen"
    d = patch(client, d, stage="new")
    assert d["lost_reason"] is None
    d = move(client, d, "lost")
    assert d["lost_reason"] is None
    d = patch(client, d, lost_reason="Chose a competitor")
    assert d["lost_reason"] == "Chose a competitor"
    assert move(client, d, "qualified")["lost_reason"] is None


def test_lost_reason_only_on_lost_deals(client, make):
    # Refused, not dropped: a reason saved after a move to Lost that failed must not look saved.
    org = make.org()
    r = client.post(
        "/api/deals",
        json={
            "name": "X",
            "organization_id": org["id"],
            "stage": "proposal",
            "value_cents": 1,
            "close_date": "2027-01-01",
            "lost_reason": "nope",
        },
    )
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "lost_reason"]
    d = make.deal(stage="proposal")
    r = client.patch(f"/api/deals/{d['id']}", json={"lost_reason": "nope"})
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "lost_reason"]
    assert ok(client.get(f"/api/deals/{d['id']}"))["lost_reason"] is None
    # Moving to Lost and giving the reason in the same save is fine.
    assert (
        patch(client, d, stage="lost", lost_reason="Budget frozen")["lost_reason"]
        == "Budget frozen"
    )
    # A null reason is fine on any stage (the form sends every field).
    assert patch(client, d, stage="new", lost_reason=None)["lost_reason"] is None


def test_patch_with_only_lost_reason_changes_nothing_else(client, make, engine):
    d = make.deal(stage="lost", close_date="2026-12-11")
    before = ok(client.get(f"/api/deals/{d['id']}"))
    after = patch(client, d, lost_reason="Built it in house")
    for key in (
        "stage",
        "probability",
        "close_date",
        "value_cents",
        "position",
        "organization_id",
        "main_contact_id",
    ):
        assert after[key] == before[key], key
    assert changes(engine, d["id"]) == []


def test_lost_reason_sent_as_null_or_blank_is_accepted(client, make):
    # A form sends every field, so a null or blank reason must be fine on create and on PATCH.
    org = make.org()
    r = client.post(
        "/api/deals",
        json={
            "name": "Null reason",
            "organization_id": org["id"],
            "value_cents": 100,
            "close_date": "2027-01-01",
            "lost_reason": None,
        },
    )
    d = ok(r, 201)
    assert d["lost_reason"] is None
    lost = make.deal(stage="lost", lost_reason="Budget frozen")
    assert patch(client, lost, lost_reason=None)["lost_reason"] is None
    assert patch(client, lost, lost_reason="   ")["lost_reason"] is None


def test_lost_reason_over_200_characters_refused(client, make):
    d = make.deal(stage="lost")
    r = client.patch(f"/api/deals/{d['id']}", json={"lost_reason": "x" * 201})
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "lost_reason"]
    assert patch(client, d, lost_reason="x" * 200)["lost_reason"] == "x" * 200


def test_every_stage_change_writes_one_row_and_other_saves_none(client, make, engine):
    d = make.deal(stage="new")
    assert changes(engine, d["id"]) == []  # creating isn't a change
    patch(client, d, name="Renamed", value_cents=123)
    patch(client, d, stage="new")
    assert changes(engine, d["id"]) == []
    patch(client, d, stage="proposal")
    move(client, d, "negotiation")
    move(client, d, "negotiation", index=0)  # same column: no change
    patch(client, d, stage="won")
    assert changes(engine, d["id"]) == [
        ("new", "proposal"),
        ("proposal", "negotiation"),
        ("negotiation", "won"),
    ]


def test_organization_is_required(client, make):
    r = client.post(
        "/api/deals",
        json={"name": "X", "stage": "new", "value_cents": 1, "close_date": "2027-01-01"},
    )
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "organization_id"]
    r = client.post(
        "/api/deals",
        json={"name": "X", "organization_id": 999, "value_cents": 1, "close_date": "2027-01-01"},
    )
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "organization_id"]
    d = make.deal()
    r = client.patch(f"/api/deals/{d['id']}", json={"organization_id": None})
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "organization_id"]


def test_deal_with_no_organization_can_still_move_and_take_a_reason(client, make):
    org = make.org()
    d = make.deal(organization_id=org["id"])
    ok(client.delete(f"/api/organizations/{org['id']}"), 204)
    d = move(client, d, "lost")
    assert patch(client, d, lost_reason="Went quiet")["lost_reason"] == "Went quiet"


def test_value_must_be_zero_or_more(client, make):
    org = make.org()
    r = client.post(
        "/api/deals",
        json={
            "name": "X",
            "organization_id": org["id"],
            "value_cents": -1,
            "close_date": "2027-01-01",
        },
    )
    assert r.status_code == 422
    assert make.deal(value_cents=0)["value_cents"] == 0


def test_unknown_main_contact_refused(client, make):
    org = make.org()
    r = client.post(
        "/api/deals",
        json={
            "name": "X",
            "organization_id": org["id"],
            "main_contact_id": 999,
            "value_cents": 1,
            "close_date": "2027-01-01",
        },
    )
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "main_contact_id"]
