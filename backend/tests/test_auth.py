"""Every route but /health and /config needs a valid token, and the person comes from it (U5,
Concern 17)."""

import re
import time

import pytest
from accountable.auth_stand_in import TEST_PEOPLE, StandIn
from accountable.main import create_app
from conftest import ANA, BEN, LOCAL, auth_header, make_settings, ok, sign_token
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

OPEN_PATHS = {"/api/health", "/api/config"}


def _signed_in_routes(app) -> list[tuple[str, str]]:
    """Every method and path under /api that needs a token, read from the app's own list of
    its routes, so a new route can't be missed."""
    found = []
    for path, operations in app.openapi()["paths"].items():
        if path in OPEN_PATHS or path.startswith("/api/test/"):
            continue
        concrete = re.sub(r"\{[^}]+\}", "1", path)
        found.extend((method.upper(), concrete) for method in operations)
    return found


def _bad_tokens() -> dict[str, dict[str, str]]:
    other_key = ec.generate_private_key(ec.SECP256R1())
    return {
        "none": {},
        "empty bearer": {"Authorization": "Bearer "},
        "another scheme": {"Authorization": f"Basic {sign_token()}"},
        "malformed": {"Authorization": "Bearer not.a.token"},
        "expired": auth_header(exp=int(time.time()) - 60),
        "wrong audience": auth_header(aud="anon"),
        "wrong issuer": auth_header(iss="https://elsewhere.supabase.test/auth/v1"),
        "no email": auth_header(email=None),
        "another key": {"Authorization": f"Bearer {sign_token(key=other_key)}"},
    }


BAD_TOKENS = _bad_tokens()


def test_the_route_walk_finds_the_api(client):
    routes = _signed_in_routes(client.app)
    assert ("GET", "/api/organizations") in routes
    assert ("POST", "/api/deals/1/move") in routes
    assert ("GET", "/api/me") in routes
    assert len(routes) > 25


@pytest.mark.parametrize("token_name", BAD_TOKENS)
def test_every_signed_in_route_refuses_a_bad_token(client, token_name):
    headers = {"Authorization": "", **BAD_TOKENS[token_name]}
    for method, path in _signed_in_routes(client.app):
        response = client.request(method, path, json={}, headers=headers)
        assert response.status_code == 401, (method, path, response.text)
        assert response.headers["www-authenticate"] == "Bearer"


def test_open_routes_need_no_token(client):
    no_token = {"Authorization": ""}
    assert client.get("/api/health", headers=no_token).status_code == 200
    assert client.get("/api/config", headers=no_token).status_code == 200


def test_a_valid_token_gets_through(client):
    assert ok(client.get("/api/organizations")) == []


def test_outside_test_mode_a_stand_in_token_is_refused(tmp_path):
    stand_in_token = StandIn().session(TEST_PEOPLE[0])["access_token"]
    app = create_app(make_settings(tmp_path / "real.db"))
    with TestClient(app, base_url=LOCAL) as c:
        r = c.get("/api/me", headers={"Authorization": f"Bearer {stand_in_token}"})
    assert r.status_code == 401


def test_the_person_comes_from_the_token_not_the_query_or_headers(client):
    me = ok(client.get(f"/api/me?id={BEN.id}", headers={"X-User-Id": BEN.id}))
    assert me["id"] == ANA.id


def test_a_request_body_cant_name_who_added_a_record(client):
    r = client.post("/api/organizations", json={"name": "Sneaky", "created_by": BEN.id})
    assert r.status_code == 422
