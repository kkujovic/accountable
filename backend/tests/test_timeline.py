from datetime import datetime, timedelta

from conftest import ok


def at(hours_ago: float) -> str:
    from accountable import clock

    return (clock.now_utc() - timedelta(hours=hours_ago)).isoformat()


def test_deal_timeline_mixes_activities_and_stage_changes_newest_first(client, make, clock):
    d = make.deal(stage="new")
    make.activity(deal_id=d["id"], description="oldest", occurred_at=at(5))
    clock.set(datetime(2026, 12, 11, 9, 0))
    ok(client.patch(f"/api/deals/{d['id']}", json={"stage": "proposal"}))
    clock.set(datetime(2026, 12, 11, 12, 0))
    make.activity(deal_id=d["id"], description="newest", occurred_at=at(0))
    make.activity(deal_id=d["id"], description="middle", occurred_at=at(1))

    entries = ok(client.get(f"/api/deals/{d['id']}/timeline"))
    labels = [e["description"] or f"{e['from_stage']}->{e['to_stage']}" for e in entries]
    assert labels == ["newest", "middle", "new->proposal", "oldest"]
    assert all(not e["from_other_record"] for e in entries)


def test_contact_timeline(client, make):
    c = make.contact()
    d = make.deal(main_contact_id=c["id"], name="Acme renewal", stage="new")
    other_deal = make.deal(name="Not theirs")
    make.activity(contact_id=c["id"], description="on contact", occurred_at=at(3))
    make.activity(deal_id=d["id"], description="on deal", occurred_at=at(2))
    make.activity(deal_id=other_deal["id"], description="elsewhere", occurred_at=at(1))
    ok(client.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"}))

    entries = ok(client.get(f"/api/contacts/{c['id']}/timeline"))
    assert [e["kind"] for e in entries] == ["stage_change", "activity", "activity"]
    assert [e["description"] for e in entries[1:]] == ["on deal", "on contact"]
    on_deal = entries[1]
    assert on_deal["from_other_record"] and on_deal["deal_name"] == "Acme renewal"
    assert entries[0]["from_other_record"] and entries[0]["deal_name"] == "Acme renewal"
    assert not entries[2]["from_other_record"]


def test_changing_the_main_contact_moves_the_deals_entries(client, make):
    first = make.contact()
    second = make.contact()
    d = make.deal(main_contact_id=first["id"])
    make.activity(deal_id=d["id"], description="on deal")
    assert len(ok(client.get(f"/api/contacts/{first['id']}/timeline"))) == 1
    ok(client.patch(f"/api/deals/{d['id']}", json={"main_contact_id": second["id"]}))
    assert ok(client.get(f"/api/contacts/{first['id']}/timeline")) == []
    assert [e["description"] for e in ok(client.get(f"/api/contacts/{second['id']}/timeline"))] == [
        "on deal"
    ]


def test_missing_records(client):
    assert client.get("/api/deals/999/timeline").status_code == 404
    assert client.get("/api/contacts/999/timeline").status_code == 404
