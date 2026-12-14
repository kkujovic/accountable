"""The API answers only requests addressed to this computer (DNS rebinding)."""

import pytest
from fastapi.testclient import TestClient

from accountable.main import create_app


@pytest.mark.parametrize("host", ["localhost", "127.0.0.1", "localhost:5173", "127.0.0.1:8000"])
def test_local_hosts_are_answered(settings, host):
    with TestClient(create_app(settings), base_url="http://localhost") as c:
        assert c.get("/api/organizations", headers={"host": host}).status_code == 200


@pytest.mark.parametrize("host", ["evil.example", "rebind.attacker.test:8000", "testserver"])
def test_other_hosts_are_refused(settings, host):
    with TestClient(create_app(settings), base_url="http://localhost") as c:
        c.post("/api/organizations", json={"name": "Secret Ltd"})
        r = c.get("/api/organizations", headers={"host": host})
        assert r.status_code == 400
        assert "Secret Ltd" not in r.text
