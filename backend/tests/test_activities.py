from conftest import ok


def test_crud(client, make, clock):
    c = make.contact()
    a = make.activity(
        contact_id=c["id"], type="call", description="Intro call", follow_up_date=clock.days(3)
    )
    assert (a["type"], a["description"], a["follow_up_done"]) == ("call", "Intro call", False)
    a = ok(
        client.patch(
            f"/api/activities/{a['id']}",
            json={"description": "Intro call, went well", "follow_up_done": True},
        )
    )
    assert a["description"] == "Intro call, went well" and a["follow_up_done"] is True
    ok(client.delete(f"/api/activities/{a['id']}"), 204)
    assert client.get(f"/api/activities/{a['id']}").status_code == 404


def test_required_fields(client, make, clock):
    c = make.contact()
    base = {
        "type": "note",
        "contact_id": c["id"],
        "description": "x",
        "occurred_at": clock.iso_now(),
    }
    for field in ("type", "description", "occurred_at"):
        body = {k: v for k, v in base.items() if k != field}
        assert client.post("/api/activities", json=body).status_code == 422, field
    assert client.post("/api/activities", json={**base, "description": "  "}).status_code == 422
    assert client.post("/api/activities", json={**base, "type": "meeting"}).status_code == 422


def test_exactly_one_of_contact_or_deal(client, make, clock):
    c = make.contact()
    d = make.deal()
    base = {"type": "note", "description": "x", "occurred_at": clock.iso_now()}
    assert client.post("/api/activities", json=base).status_code == 422
    assert (
        client.post(
            "/api/activities", json={**base, "contact_id": c["id"], "deal_id": d["id"]}
        ).status_code
        == 422
    )
    assert client.post("/api/activities", json={**base, "contact_id": 999}).status_code == 422
    assert client.post("/api/activities", json={**base, "deal_id": d["id"]}).status_code == 201


def test_future_time_refused_beyond_one_minute(client, make, clock):
    c = make.contact()
    base = {"type": "note", "contact_id": c["id"], "description": "x"}
    assert (
        client.post(
            "/api/activities", json={**base, "occurred_at": clock.iso_now(minutes=1)}
        ).status_code
        == 201
    )
    r = client.post("/api/activities", json={**base, "occurred_at": clock.iso_now(minutes=2)})
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "occurred_at"]
    a = make.activity(contact_id=c["id"])
    assert (
        client.patch(
            f"/api/activities/{a['id']}", json={"occurred_at": clock.iso_now(minutes=60)}
        ).status_code
        == 422
    )


def test_done_only_with_a_follow_up_date(client, make, clock):
    c = make.contact()
    base = {
        "type": "note",
        "contact_id": c["id"],
        "description": "x",
        "occurred_at": clock.iso_now(),
    }
    r = client.post("/api/activities", json={**base, "follow_up_done": True})
    assert r.status_code == 422 and r.json()["detail"][0]["loc"] == ["body", "follow_up_done"]
    a = make.activity(contact_id=c["id"])
    assert (
        client.patch(f"/api/activities/{a['id']}", json={"follow_up_done": True}).status_code == 422
    )


def test_clearing_the_follow_up_date_clears_done(client, make, clock):
    c = make.contact()
    a = make.activity(contact_id=c["id"], follow_up_date=clock.days(1), follow_up_done=True)
    assert a["follow_up_done"] is True
    a = ok(client.patch(f"/api/activities/{a['id']}", json={"follow_up_date": None}))
    assert a["follow_up_date"] is None and a["follow_up_done"] is False


def test_times_round_trip_in_utc(make):
    c = make.contact()
    a = make.activity(contact_id=c["id"], occurred_at="2026-12-10T09:30:00+02:00")
    assert a["occurred_at"] == "2026-12-10T07:30:00Z"
