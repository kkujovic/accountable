from conftest import ok


def test_create_read_update(client, make):
    org = make.org(name="  Acme Corp ", website="acme.example", industry="Logistics", notes="")
    assert org["name"] == "Acme Corp"
    assert org["notes"] is None  # blank becomes null
    got = ok(client.get(f"/api/organizations/{org['id']}"))
    assert got["industry"] == "Logistics"
    updated = ok(client.patch(f"/api/organizations/{org['id']}", json={"industry": "Freight"}))
    assert updated["industry"] == "Freight"
    assert updated["name"] == "Acme Corp"  # untouched fields stay


def test_name_is_required(client, make):
    assert client.post("/api/organizations", json={"name": "   "}).status_code == 422
    assert client.post("/api/organizations", json={}).status_code == 422
    org = make.org()
    r = client.patch(f"/api/organizations/{org['id']}", json={"name": None})
    assert r.status_code == 422
    assert r.json()["detail"][0]["loc"] == ["body", "name"]


def test_unknown_fields_and_missing_records(client):
    assert client.post("/api/organizations", json={"name": "A", "colour": "red"}).status_code == 422
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "x"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404


def test_list_counts_contacts_open_deals_and_open_value(client, make):
    org = make.org(name="Acme")
    other = make.org(name="Zeta")
    make.contact(organization_id=org["id"])
    make.contact(organization_id=org["id"])
    make.contact(organization_id=other["id"])
    make.deal(organization_id=org["id"], stage="new", value_cents=100_00)
    make.deal(organization_id=org["id"], stage="proposal", value_cents=250_00)
    make.deal(organization_id=org["id"], stage="won", value_cents=999_00)
    make.deal(organization_id=org["id"], stage="lost", value_cents=888_00)

    rows = {o["name"]: o for o in ok(client.get("/api/organizations"))}
    assert rows["Acme"]["contact_count"] == 2
    assert rows["Acme"]["open_deal_count"] == 2
    assert rows["Acme"]["open_value_cents"] == 350_00
    assert rows["Zeta"]["contact_count"] == 1
    assert rows["Zeta"]["open_deal_count"] == 0
    assert rows["Zeta"]["open_value_cents"] == 0


def test_detail_includes_contacts_and_deals(client, make):
    org = make.org()
    c = make.contact(organization_id=org["id"])
    d = make.deal(organization_id=org["id"], stage="proposal")
    make.contact()  # someone else's
    detail = ok(client.get(f"/api/organizations/{org['id']}"))
    assert [x["id"] for x in detail["contacts"]] == [c["id"]]
    assert [x["id"] for x in detail["deals"]] == [d["id"]]
    assert detail["deals"][0]["stage"] == "proposal"
    assert detail["contact_count"] == 1 and detail["open_deal_count"] == 1


def test_delete_impact_counts(client, make):
    org = make.org()
    for _ in range(4):
        make.contact(organization_id=org["id"])
    for _ in range(3):
        make.deal(organization_id=org["id"])
    assert ok(client.get(f"/api/organizations/{org['id']}/delete-impact")) == {
        "contacts": 4,
        "deals": 3,
    }


def test_delete_keeps_contacts_and_deals_with_no_organization(client, make):
    org = make.org()
    c = make.contact(organization_id=org["id"])
    d = make.deal(organization_id=org["id"])
    ok(client.delete(f"/api/organizations/{org['id']}"), 204)

    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    contact = ok(client.get(f"/api/contacts/{c['id']}"))
    deal = ok(client.get(f"/api/deals/{d['id']}"))
    assert contact["organization_id"] is None and contact["organization_name"] is None
    assert deal["organization_id"] is None and deal["organization_name"] is None
