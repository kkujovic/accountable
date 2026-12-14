from conftest import ok


def by_id(client):
    return {d["id"]: d for d in ok(client.get("/api/deals"))}


def test_names_and_expected_revenue(client, make):
    org = make.org(name="Acme")
    c = make.contact(first_name="Ana", last_name="Souza")
    d = make.deal(
        organization_id=org["id"],
        main_contact_id=c["id"],
        stage="proposal",
        value_cents=125_000_00,
        probability=33,
    )
    row = by_id(client)[d["id"]]
    assert row["organization_name"] == "Acme"
    assert row["main_contact_name"] == "Ana Souza"
    assert row["expected_cents"] == 41_250_00


def test_late_deals(client, make, clock):
    late = make.deal(stage="proposal", close_date=clock.days(-3))
    due_today = make.deal(stage="proposal", close_date=clock.days(0))
    won = make.deal(stage="won")
    lost = make.deal(stage="lost")
    rows = by_id(client)
    assert rows[late["id"]]["is_late"] and rows[late["id"]]["days_late"] == 3
    assert not rows[due_today["id"]]["is_late"] and rows[due_today["id"]]["days_late"] == 0
    # Closed deals are never late, even once their close date has passed.
    clock.set_date(clock.today.replace(day=25))
    rows = by_id(client)
    assert not rows[won["id"]]["is_late"]
    assert not rows[lost["id"]]["is_late"]
    assert rows[due_today["id"]]["days_late"] == 14


def test_deal_with_no_organization_lists_with_null(client, make):
    org = make.org()
    d = make.deal(organization_id=org["id"])
    client.delete(f"/api/organizations/{org['id']}")
    row = by_id(client)[d["id"]]
    assert row["organization_id"] is None and row["organization_name"] is None


def test_delete_removes_activities_and_stage_changes(client, make):
    d = make.deal(stage="new")
    client.patch(f"/api/deals/{d['id']}", json={"stage": "proposal"})
    a = make.activity(deal_id=d["id"])
    assert ok(client.get(f"/api/deals/{d['id']}/delete-impact")) == {
        "activities": 1,
        "stage_changes": 1,
    }
    ok(client.delete(f"/api/deals/{d['id']}"), 204)
    assert client.get(f"/api/deals/{d['id']}").status_code == 404
    assert client.get(f"/api/activities/{a['id']}").status_code == 404
    assert client.get(f"/api/deals/{d['id']}/timeline").status_code == 404


def test_detail_has_organization_and_main_contact(client, make):
    org = make.org(name="Acme")
    c = make.contact(first_name="Ana", last_name="Souza")
    d = make.deal(organization_id=org["id"], main_contact_id=c["id"])
    detail = ok(client.get(f"/api/deals/{d['id']}"))
    assert detail["organization"]["name"] == "Acme"
    assert detail["main_contact"]["full_name"] == "Ana Souza"
