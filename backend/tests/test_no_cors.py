"""The API answers any host name, since the token protects it, and sends no CORS headers, so
other sites' pages can't call it (R8)."""

import pytest
from conftest import ok


@pytest.mark.parametrize(
    "host", ["localhost", "127.0.0.1:8000", "accountable.onrender.com", "evil.example"]
)
def test_any_host_name_is_answered(client, host):
    ok(client.get("/api/organizations", headers={"host": host}))


def test_a_cross_site_preflight_gets_no_cors_headers(client):
    response = client.options(
        "/api/organizations",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization",
        },
    )
    assert not [h for h in response.headers if h.lower().startswith("access-control-")]


def test_a_cross_site_request_gets_no_cors_headers(client):
    response = client.get("/api/organizations", headers={"Origin": "https://evil.example"})
    assert not [h for h in response.headers if h.lower().startswith("access-control-")]
