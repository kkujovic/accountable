from accountable.config import Settings
from conftest import make_settings, ok, signed_in_client


def test_reset_is_absent_by_default(client):
    assert client.post("/api/test/reset").status_code == 404


def test_reset_is_present_in_test_mode(tmp_path):
    settings = make_settings(tmp_path / "t.db", test_mode=True)
    with signed_in_client(settings) as c:
        assert ok(c.get("/api/organizations")) == []
        ok(c.post("/api/test/reset", headers={"Authorization": ""}), 204)
        assert len(ok(c.get("/api/organizations"))) == 15


def test_test_mode_comes_only_from_the_environment():
    assert Settings.from_env(environ={}).test_mode is False
    assert Settings.from_env(environ={"ACCOUNTABLE_TEST_MODE": "1"}).test_mode is True
