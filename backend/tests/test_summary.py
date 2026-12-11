from conftest import ok


def test_counts(client, make, clock):
    org = make.org()
    make.org()
    c = make.contact(organization_id=org["id"])
    make.contact()
    make.contact()
    make.deal(organization_id=org["id"], stage="new")
    make.deal(organization_id=org["id"], stage="proposal", close_date=clock.days(-2))  # late
    make.deal(organization_id=org["id"], stage="won")
    make.deal(organization_id=org["id"], stage="lost")
    make.activity(contact_id=c["id"], follow_up_date=clock.days(-1))  # overdue
    make.activity(contact_id=c["id"], follow_up_date=clock.days(-4))  # overdue
    make.activity(contact_id=c["id"], follow_up_date=clock.days(0))  # due today
    make.activity(contact_id=c["id"], follow_up_date=clock.days(0), follow_up_done=True)  # done
    make.activity(contact_id=c["id"], follow_up_date=clock.days(2))  # later
    assert ok(client.get("/api/summary")) == {
        "organizations": 2,
        "contacts": 3,
        "deals": 4,
        "open_deals": 2,
        "follow_ups_overdue": 2,
        "follow_ups_due_today": 1,
        "late_deals": 1,
    }
