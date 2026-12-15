from conftest import make_settings, ok, signed_in_client


def test_changes_survive_a_restart(tmp_path):
    settings = make_settings(tmp_path / "keep.db", seed_new_database=True)
    with signed_in_client(settings) as first:
        org = ok(first.post("/api/organizations", json={"name": "Kept Ltd"}), 201)
        ok(first.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail"}))
        before = ok(first.get("/api/organizations"))

    with signed_in_client(settings) as second:
        assert ok(second.get(f"/api/organizations/{org['id']}"))["industry"] == "Retail"
        # Startup neither reseeds nor loses anything.
        assert ok(second.get("/api/organizations")) == before
