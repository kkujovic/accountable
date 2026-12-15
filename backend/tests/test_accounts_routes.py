"""GET /config: what the browser signs in with, and nothing secret (Concern 17, R1)."""

from accountable.config import Settings
from accountable.main import create_app
from conftest import LOCAL, make_settings, ok
from fastapi.testclient import TestClient

NO_TOKEN = {"Authorization": ""}


def test_config_gives_the_supabase_url_and_key_without_a_token(client):
    assert ok(client.get("/api/config", headers=NO_TOKEN)) == {
        "supabase_url": "https://tests.supabase.test",
        "supabase_publishable_key": "tests-publishable-key",
    }


def test_config_in_test_mode_points_at_the_stand_in(tmp_path):
    settings = Settings(db_path=tmp_path / "t.db", test_mode=True, seed_new_database=False)
    with TestClient(create_app(settings), base_url=LOCAL) as c:
        config = ok(c.get("/api/config"))
    assert config["supabase_url"] == "/api/test/auth"


def test_config_never_holds_the_database_url(tmp_path):
    database_url = "postgresql+psycopg://owner:s3cret-pass@pooler.supabase.test:5432/postgres"
    settings = make_settings(tmp_path / "unused.db", postgres_url=database_url)
    # Without `with`, the app doesn't start, so it never tries to reach the database.
    response = TestClient(create_app(settings), base_url=LOCAL).get("/api/config")
    assert response.status_code == 200
    assert "s3cret-pass" not in response.text
    assert "pooler" not in response.text
