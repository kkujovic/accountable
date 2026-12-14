from fastapi.testclient import TestClient

from accountable.config import Settings
from accountable.main import create_app
from conftest import LOCAL, ok


def test_reset_is_absent_by_default(client):
    assert client.post("/api/test/reset").status_code == 404


def test_reset_is_present_in_test_mode(tmp_path):
    settings = Settings(db_path=tmp_path / "t.db", test_mode=True, seed_new_database=False)
    with TestClient(create_app(settings), base_url=LOCAL) as c:
        assert ok(c.get("/api/organizations")) == []
        ok(c.post("/api/test/reset"), 204)
        assert len(ok(c.get("/api/organizations"))) == 15


def test_test_mode_comes_only_from_the_environment(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_TEST_MODE", raising=False)
    assert Settings.from_env().test_mode is False
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    assert Settings.from_env().test_mode is True
