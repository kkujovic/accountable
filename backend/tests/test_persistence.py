from fastapi.testclient import TestClient

from accountable.config import Settings
from accountable.main import create_app
from conftest import LOCAL, ok


def test_changes_survive_a_restart(tmp_path):
    settings = Settings(db_path=tmp_path / "keep.db", seed_new_database=True)
    with TestClient(create_app(settings), base_url=LOCAL) as first:
        org = ok(first.post("/api/organizations", json={"name": "Kept Ltd"}), 201)
        ok(first.patch(f"/api/organizations/{org['id']}", json={"industry": "Retail"}))
        before = ok(first.get("/api/organizations"))

    with TestClient(create_app(settings), base_url=LOCAL) as second:
        assert ok(second.get(f"/api/organizations/{org['id']}"))["industry"] == "Retail"
        # Startup neither reseeds nor loses anything.
        assert ok(second.get("/api/organizations")) == before
