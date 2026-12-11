def test_stages_in_order_with_probabilities(client):
    body = client.get("/api/meta").json()
    stages = [(s["key"], s["label"], s["probability"], s["is_open"]) for s in body["stages"]]
    assert stages == [
        ("new", "New", 10, True),
        ("qualified", "Qualified", 25, True),
        ("proposal", "Proposal", 50, True),
        ("negotiation", "Negotiation", 75, True),
        ("won", "Won", 100, False),
        ("lost", "Lost", 0, False),
    ]
    assert [s["order"] for s in body["stages"]] == [0, 1, 2, 3, 4, 5]


def test_statuses_and_types(client):
    body = client.get("/api/meta").json()
    assert [c["key"] for c in body["contact_statuses"]] == ["lead", "qualified", "customer"]
    assert [t["key"] for t in body["activity_types"]] == ["note", "call", "email"]


def test_startup_creates_the_database_file(settings, client):
    assert settings.db_path.exists()
