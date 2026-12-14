from conftest import ok


def test_crud_and_status_defaults_to_lead(client, make):
    org = make.org(name="Acme")
    c = make.contact(
        first_name="Ana", last_name="Souza", email="ana@acme.example", organization_id=org["id"]
    )
    assert c["status"] == "lead"
    assert c["full_name"] == "Ana Souza"
    assert c["organization_name"] == "Acme"
    updated = ok(
        client.patch(f"/api/contacts/{c['id']}", json={"status": "qualified", "job_title": "CFO"})
    )
    assert updated["status"] == "qualified" and updated["job_title"] == "CFO"
    ok(client.delete(f"/api/contacts/{c['id']}"), 204)
    assert client.get(f"/api/contacts/{c['id']}").status_code == 404


def test_validation(client, make):
    assert client.post("/api/contacts", json={"first_name": "A"}).status_code == 422
    assert (
        client.post(
            "/api/contacts", json={"first_name": "A", "last_name": "B", "status": "vip"}
        ).status_code
        == 422
    )
    r = client.post(
        "/api/contacts", json={"first_name": "A", "last_name": "B", "email": "not-an-email"}
    )
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "email"]
    r = client.post(
        "/api/contacts", json={"first_name": "A", "last_name": "B", "organization_id": 999}
    )
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "organization_id"]
    c = make.contact()
    assert client.patch(f"/api/contacts/{c['id']}", json={"status": None}).status_code == 422


def test_organization_is_optional_and_can_be_cleared(client, make):
    org = make.org()
    c = make.contact(organization_id=org["id"])
    cleared = ok(client.patch(f"/api/contacts/{c['id']}", json={"organization_id": None}))
    assert cleared["organization_id"] is None


def test_status_filter_and_counts(client, make):
    make.contact(status="lead")
    make.contact(status="lead")
    make.contact(status="qualified")
    make.contact(status="customer")
    make.contact(status="customer")
    make.contact(status="customer")
    assert {c["status"] for c in ok(client.get("/api/contacts?status=lead"))} == {"lead"}
    assert len(ok(client.get("/api/contacts?status=customer"))) == 3
    assert len(ok(client.get("/api/contacts"))) == 6
    assert client.get("/api/contacts?status=vip").status_code == 422
    assert ok(client.get("/api/contacts/status-counts")) == {
        "all": 6,
        "lead": 2,
        "qualified": 1,
        "customer": 3,
    }


def test_detail_includes_organization_and_deals(client, make):
    org = make.org(name="Acme")
    c = make.contact(organization_id=org["id"])
    d = make.deal(organization_id=org["id"], main_contact_id=c["id"])
    make.deal(organization_id=org["id"])  # not theirs
    detail = ok(client.get(f"/api/contacts/{c['id']}"))
    assert detail["organization"]["name"] == "Acme"
    assert [x["id"] for x in detail["deals"]] == [d["id"]]


def test_delete_impact_and_delete(client, make):
    c = make.contact()
    d = make.deal(main_contact_id=c["id"])
    a1 = make.activity(contact_id=c["id"])
    make.activity(contact_id=c["id"])
    on_deal = make.activity(deal_id=d["id"])
    assert ok(client.get(f"/api/contacts/{c['id']}/delete-impact")) == {"activities": 2, "deals": 1}

    ok(client.delete(f"/api/contacts/{c['id']}"), 204)
    assert client.get(f"/api/activities/{a1['id']}").status_code == 404
    deal = ok(client.get(f"/api/deals/{d['id']}"))
    assert deal["main_contact_id"] is None and deal["main_contact"] is None
    # The deal's own activities stay.
    assert client.get(f"/api/activities/{on_deal['id']}").status_code == 200
