"""Who added each record and who last changed it (U7, U8)."""

from datetime import datetime

import pytest
from accountable.schema import organizations
from conftest import ANA, BEN, ok
from sqlalchemy import insert

ANA_SHOWN = {"id": ANA.id, "name": "Ana Ruiz", "initials": "AR"}
BEN_SHOWN = {"id": BEN.id, "name": "Ben Ode", "initials": "BO"}


def _people(record: dict) -> tuple:
    return record["created_by"], record["updated_by"]


@pytest.fixture
def records(make):
    org = make.org()
    contact = make.contact(organization_id=org["id"])
    deal = make.deal(organization_id=org["id"], main_contact_id=contact["id"])
    activity = make.activity(deal_id=deal["id"])
    return {"organization": org, "contact": contact, "deal": deal, "activity": activity}


def test_creating_each_kind_of_record_sets_both_people(records):
    for kind, record in records.items():
        assert _people(record) == (ANA_SHOWN, ANA_SHOWN), kind


@pytest.mark.parametrize(
    ("path", "kind", "change"),
    [
        ("organizations", "organization", {"industry": "Retail"}),
        ("contacts", "contact", {"job_title": "Buyer"}),
        ("deals", "deal", {"value_cents": 5}),
        ("activities", "activity", {"description": "Edited"}),
    ],
)
def test_a_change_by_a_second_person_sets_only_who_last_changed_it(
    client, records, as_ben, path, kind, change
):
    record_id = records[kind]["id"]
    changed = ok(client.patch(f"/api/{path}/{record_id}", json=change, headers=as_ben))
    assert _people(changed) == (ANA_SHOWN, BEN_SHOWN)
    assert changed["updated_at"] >= changed["created_at"]


def test_record_pages_show_both_people(client, records, as_ben):
    ok(client.patch(f"/api/deals/{records['deal']['id']}", json={"name": "X"}, headers=as_ben))
    org_page = ok(client.get(f"/api/organizations/{records['organization']['id']}"))
    assert _people(org_page) == (ANA_SHOWN, ANA_SHOWN)
    assert _people(org_page["deals"][0]) == (ANA_SHOWN, BEN_SHOWN)
    assert _people(org_page["contacts"][0]) == (ANA_SHOWN, ANA_SHOWN)
    deal_page = ok(client.get(f"/api/deals/{records['deal']['id']}"))
    assert _people(deal_page) == (ANA_SHOWN, BEN_SHOWN)
    assert _people(deal_page["organization"]) == (ANA_SHOWN, ANA_SHOWN)
    assert _people(deal_page["main_contact"]) == (ANA_SHOWN, ANA_SHOWN)
    contact_page = ok(client.get(f"/api/contacts/{records['contact']['id']}"))
    assert _people(contact_page["organization"]) == (ANA_SHOWN, ANA_SHOWN)
    assert _people(contact_page["deals"][0]) == (ANA_SHOWN, BEN_SHOWN)


def test_lists_and_the_board_carry_the_people(client, records):
    for path in ("organizations", "contacts", "deals"):
        assert _people(ok(client.get(f"/api/{path}"))[0]) == (ANA_SHOWN, ANA_SHOWN), path
    new_column = ok(client.get("/api/pipeline"))["columns"][0]
    assert _people(new_column["deals"][0]) == (ANA_SHOWN, ANA_SHOWN)


def test_winning_a_deal_makes_the_winner_the_contacts_last_changer(client, records, as_ben):
    ok(client.patch(f"/api/deals/{records['deal']['id']}", json={"stage": "won"}, headers=as_ben))
    contact = ok(client.get(f"/api/contacts/{records['contact']['id']}"))
    assert contact["status"] == "customer"
    assert _people(contact) == (ANA_SHOWN, BEN_SHOWN)


def test_winning_on_the_board_makes_the_mover_the_contacts_last_changer(client, records, as_ben):
    deal_id = records["deal"]["id"]
    ok(client.post(f"/api/deals/{deal_id}/move", json={"stage": "won", "index": 0}, headers=as_ben))
    contact = ok(client.get(f"/api/contacts/{records['contact']['id']}"))
    assert _people(contact) == (ANA_SHOWN, BEN_SHOWN)


def test_a_move_sets_the_deals_last_changer_but_not_the_cards_beside_it(
    client, make, as_ben, clock
):
    org = make.org()
    first, second, third = (make.deal(organization_id=org["id"]) for _ in range(3))
    clock.set(datetime(2026, 12, 11, 15))
    # The column is third, second, first (new deals go on top); move first to the top.
    moved = ok(
        client.post(
            f"/api/deals/{first['id']}/move", json={"stage": "new", "index": 0}, headers=as_ben
        )
    )
    assert _people(moved) == (ANA_SHOWN, BEN_SHOWN)
    for other in (second, third):
        after = ok(client.get(f"/api/deals/{other['id']}"))
        assert _people(after) == (ANA_SHOWN, ANA_SHOWN)
        assert after["updated_at"] == other["updated_at"]


def test_a_move_to_another_stage_sets_the_deals_last_changer(client, records, as_ben):
    deal_id = records["deal"]["id"]
    moved = ok(
        client.post(
            f"/api/deals/{deal_id}/move", json={"stage": "proposal", "index": 0}, headers=as_ben
        )
    )
    assert _people(moved) == (ANA_SHOWN, BEN_SHOWN)


def test_a_drop_back_in_the_same_place_is_not_a_change(client, records, as_ben):
    deal = records["deal"]
    moved = ok(
        client.post(
            f"/api/deals/{deal['id']}/move", json={"stage": "new", "index": 0}, headers=as_ben
        )
    )
    assert _people(moved) == (ANA_SHOWN, ANA_SHOWN)


def test_deleting_an_organization_leaves_who_changed_its_contacts_and_deals(
    client, records, as_ben
):
    ok(client.delete(f"/api/organizations/{records['organization']['id']}", headers=as_ben), 204)
    contact = ok(client.get(f"/api/contacts/{records['contact']['id']}"))
    deal = ok(client.get(f"/api/deals/{records['deal']['id']}"))
    assert contact["organization_id"] is None and deal["organization_id"] is None
    assert _people(contact) == (ANA_SHOWN, ANA_SHOWN)
    assert _people(deal) == (ANA_SHOWN, ANA_SHOWN)


def test_deleting_a_contact_leaves_who_changed_their_deals(client, records, as_ben):
    ok(client.delete(f"/api/contacts/{records['contact']['id']}", headers=as_ben), 204)
    deal = ok(client.get(f"/api/deals/{records['deal']['id']}"))
    assert deal["main_contact_id"] is None
    assert _people(deal) == (ANA_SHOWN, ANA_SHOWN)


@pytest.mark.parametrize("field", ["created_by", "updated_by"])
@pytest.mark.parametrize(
    ("method", "path"),
    [("post", "/api/organizations"), ("post", "/api/contacts"), ("post", "/api/activities")],
)
def test_a_body_naming_the_people_is_refused(client, method, path, field):
    response = client.request(method.upper(), path, json={field: BEN.id})
    assert response.status_code == 422
    assert any(e["loc"][-1] == field for e in response.json()["detail"])


def test_a_patch_naming_the_people_is_refused(client, records):
    response = client.patch(f"/api/deals/{records['deal']['id']}", json={"updated_by": BEN.id})
    assert response.status_code == 422


def test_a_record_with_no_one_recorded_returns_null(client):
    with client.app.state.engine.begin() as conn:
        conn.execute(insert(organizations).values(name="From before sign-in"))
    org = ok(client.get("/api/organizations"))[0]
    assert _people(org) == (None, None)


def test_timelines_carry_who_logged_each_activity(client, records, as_ben):
    deal_id = records["deal"]["id"]
    ok(
        client.post(
            "/api/activities",
            json={
                "type": "call",
                "deal_id": deal_id,
                "description": "Ben called",
                "occurred_at": records["activity"]["occurred_at"],
            },
            headers=as_ben,
        ),
        201,
    )
    for path in (
        f"/api/deals/{deal_id}/timeline",
        f"/api/contacts/{records['contact']['id']}/timeline",
    ):
        logged = {e["description"]: e["created_by"] for e in ok(client.get(path))}
        assert logged == {"Something happened": ANA_SHOWN, "Ben called": BEN_SHOWN}, path


def test_recent_activity_and_follow_ups_carry_who_logged_them(client, records, clock):
    ok(
        client.patch(
            f"/api/activities/{records['activity']['id']}", json={"follow_up_date": clock.days(1)}
        )
    )
    dashboard = ok(client.get("/api/dashboard"))
    activities = [e for e in dashboard["recent_activity"] if e["kind"] == "activity"]
    assert [e["created_by"] for e in activities] == [ANA_SHOWN]
    assert [f["created_by"] for f in dashboard["follow_ups"]] == [ANA_SHOWN]


def test_stage_changes_have_no_one_recorded(client, records):
    ok(client.patch(f"/api/deals/{records['deal']['id']}", json={"stage": "qualified"}))
    timeline = ok(client.get(f"/api/deals/{records['deal']['id']}/timeline"))
    change = next(e for e in timeline if e["kind"] == "stage_change")
    assert change["created_by"] is None
