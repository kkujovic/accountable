"""The stand-in for Supabase Auth, in test mode only (U12)."""

import pytest
from accountable.auth_stand_in import TEST_PASSWORD, TEST_PEOPLE
from accountable.main import create_app
from conftest import LOCAL, make_settings, ok
from fastapi.testclient import TestClient

AUTH = "/api/test/auth/auth/v1"


@pytest.fixture
def test_mode(tmp_path):
    settings = make_settings(tmp_path / "stand-in.db", test_mode=True)
    with TestClient(create_app(settings), base_url=LOCAL) as c:
        yield c


def _sign_in(client, email: str, password: str = TEST_PASSWORD):
    return client.post(
        f"{AUTH}/token?grant_type=password", json={"email": email, "password": password}
    )


def _bearer(session: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {session['access_token']}"}


@pytest.mark.parametrize("person", TEST_PEOPLE, ids=lambda p: p.email)
def test_each_test_person_signs_in_and_the_token_works_on_the_api(test_mode, person):
    session = ok(_sign_in(test_mode, person.email))
    assert session["user"]["email"] == person.email
    assert session["expires_in"] > 0 and session["refresh_token"]
    me = ok(test_mode.get("/api/me", headers=_bearer(session)))
    assert (me["id"], me["email"]) == (person.id, person.email)


def test_the_nameless_person_is_shown_by_their_email(test_mode):
    session = ok(_sign_in(test_mode, "nameless@test.local"))
    me = ok(test_mode.get("/api/me", headers=_bearer(session)))
    assert (me["name"], me["initials"]) == ("nameless@test.local", "N")


@pytest.mark.parametrize(
    ("email", "password"),
    [("riley@test.local", "wrong"), ("nobody@test.local", TEST_PASSWORD)],
)
def test_wrong_credentials_get_the_error_supabase_js_reads_as_invalid(test_mode, email, password):
    response = _sign_in(test_mode, email, password)
    assert response.status_code == 400
    assert response.json()["error_code"] == "invalid_credentials"


def test_a_refresh_token_gives_a_new_access_token(test_mode):
    first = ok(_sign_in(test_mode, "sam@test.local"))
    renewed = ok(
        test_mode.post(
            f"{AUTH}/token?grant_type=refresh_token",
            json={"refresh_token": first["refresh_token"]},
        )
    )
    assert ok(test_mode.get("/api/me", headers=_bearer(renewed)))["email"] == "sam@test.local"


def test_a_refresh_token_is_not_an_access_token(test_mode):
    session = ok(_sign_in(test_mode, "sam@test.local"))
    headers = {"Authorization": f"Bearer {session['refresh_token']}"}
    assert test_mode.get("/api/me", headers=headers).status_code == 401


def test_a_bad_refresh_token_is_refused(test_mode):
    response = test_mode.post(
        f"{AUTH}/token?grant_type=refresh_token", json={"refresh_token": "nope"}
    )
    assert response.status_code == 400


def test_user_and_logout(test_mode):
    session = ok(_sign_in(test_mode, "riley@test.local"))
    assert (
        ok(test_mode.get(f"{AUTH}/user", headers=_bearer(session)))["email"] == "riley@test.local"
    )
    assert test_mode.get(f"{AUTH}/user").status_code == 401
    ok(test_mode.post(f"{AUTH}/logout?scope=global", headers=_bearer(session)), 204)


def test_the_key_is_published(test_mode):
    keys = ok(test_mode.get(f"{AUTH}/.well-known/jwks.json"))["keys"]
    assert [(k["kid"], k["kty"], k["crv"]) for k in keys] == [("stand-in", "EC", "P-256")]


def test_outside_test_mode_none_of_these_routes_exists(client):
    assert _sign_in(client, "riley@test.local").status_code == 404
    assert client.get(f"{AUTH}/.well-known/jwks.json").status_code == 404
    assert client.get(f"{AUTH}/user").status_code == 404
