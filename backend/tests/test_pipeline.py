import json
from pathlib import Path

import pytest
from conftest import ok

CASES = json.loads((Path(__file__).parent / "move_cases.json").read_text())["cases"]
STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]


def board(client):
    return {c["stage"]: c for c in ok(client.get("/api/pipeline"))["columns"]}


def names(client):
    return {stage: [d["name"] for d in col["deals"]] for stage, col in board(client).items()}


def assert_dense(client):
    for stage, col in board(client).items():
        assert [d["position"] for d in col["deals"]] == list(range(len(col["deals"]))), stage


def build(make, columns: dict[str, list[str]]) -> dict[str, dict]:
    org = make.org()
    made = {}
    for stage, deal_names in columns.items():
        for name in reversed(deal_names):  # each new deal goes on top
            made[name] = make.deal(name=name, stage=stage, organization_id=org["id"])
    return made


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_move(client, make, case):
    made = build(make, case["before"])
    m = case["move"]
    ok(
        client.post(
            f"/api/deals/{made[m['deal']]['id']}/move",
            json={"stage": m["stage"], "index": m["index"]},
        )
    )
    after = names(client)
    for stage, expected in case["after"].items():
        assert after[stage] == expected, stage
    assert_dense(client)


def test_board_groups_by_stage_with_totals(client, make):
    org = make.org()
    make.deal(organization_id=org["id"], stage="new", value_cents=100_00)
    make.deal(organization_id=org["id"], stage="new", value_cents=300_00)
    make.deal(organization_id=org["id"], stage="proposal", value_cents=1_000_00, probability=40)
    make.deal(organization_id=org["id"], stage="won", value_cents=5_000_00)
    make.deal(organization_id=org["id"], stage="lost", value_cents=7_000_00)
    body = ok(client.get("/api/pipeline"))
    assert [c["stage"] for c in body["columns"]] == STAGES
    cols = {c["stage"]: c for c in body["columns"]}
    assert (cols["new"]["count"], cols["new"]["value_cents"], cols["new"]["expected_cents"]) == (
        2,
        400_00,
        40_00,
    )
    assert (cols["proposal"]["value_cents"], cols["proposal"]["expected_cents"]) == (
        1_000_00,
        400_00,
    )
    assert cols["won"]["value_cents"] == 5_000_00
    # Board totals cover the open stages only (P5).
    assert body["totals"] == {"count": 3, "value_cents": 1_400_00, "expected_cents": 440_00}


def test_created_deal_goes_to_the_top(client, make):
    build(make, {"new": ["A", "B"]})
    make.deal(name="C", stage="new")
    assert names(client)["new"] == ["C", "A", "B"]
    assert_dense(client)


def test_stage_change_by_patch_goes_to_top_of_new_column_and_closes_the_gap(client, make):
    made = build(make, {"new": ["A", "B", "C"], "proposal": ["P", "Q"]})
    ok(client.patch(f"/api/deals/{made['B']['id']}", json={"stage": "proposal"}))
    after = names(client)
    assert after["new"] == ["A", "C"]
    assert after["proposal"] == ["B", "P", "Q"]
    assert_dense(client)


def test_delete_closes_the_gap(client, make):
    made = build(make, {"new": ["A", "B", "C"]})
    ok(client.delete(f"/api/deals/{made['A']['id']}"), 204)
    assert names(client)["new"] == ["B", "C"]
    assert_dense(client)


def test_move_to_won_and_lost_applies_the_stage_rules(client, make, clock, engine):
    c = make.contact(status="qualified")
    made = build(make, {"negotiation": ["N", "M"]})
    ok(
        client.patch(
            f"/api/deals/{made['N']['id']}",
            json={"main_contact_id": c["id"], "close_date": clock.days(30)},
        )
    )
    won = ok(client.post(f"/api/deals/{made['N']['id']}/move", json={"stage": "won", "index": 0}))
    assert (won["stage"], won["probability"], won["close_date"]) == ("won", 100, clock.days(0))
    assert ok(client.get(f"/api/contacts/{c['id']}"))["status"] == "customer"
    lost = ok(client.post(f"/api/deals/{made['M']['id']}/move", json={"stage": "lost", "index": 0}))
    assert (lost["stage"], lost["probability"], lost["close_date"]) == ("lost", 0, clock.days(0))
    timeline = ok(client.get(f"/api/deals/{made['M']['id']}/timeline"))
    assert [(e["from_stage"], e["to_stage"]) for e in timeline] == [("negotiation", "lost")]


def test_move_refuses_bad_input(client, make):
    d = make.deal()
    assert (
        client.post(f"/api/deals/{d['id']}/move", json={"stage": "closed", "index": 0}).status_code
        == 422
    )
    assert (
        client.post(f"/api/deals/{d['id']}/move", json={"stage": "new", "index": -1}).status_code
        == 422
    )
    assert client.post("/api/deals/999/move", json={"stage": "new", "index": 0}).status_code == 404
