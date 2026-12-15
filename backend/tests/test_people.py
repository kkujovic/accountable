"""The users table is kept from the token (U11, Concern 18); names and initials (U6)."""

import pytest
from accountable.schema import users
from accountable.services.people import display_name, initials
from conftest import ANA, BEN, Someone, auth_header, ok
from sqlalchemy import select


def _users(client) -> dict[str, dict]:
    with client.app.state.engine.connect() as conn:
        return {r["id"]: dict(r) for r in conn.execute(select(users)).mappings()}


def test_the_first_request_adds_the_person(client):
    assert _users(client) == {}
    ok(client.get("/api/organizations"))
    assert _users(client) == {
        ANA.id: {"id": ANA.id, "email": ANA.email, "display_name": "Ana Ruiz"}
    }


def test_a_token_with_a_new_name_or_email_updates_the_person(client):
    ok(client.get("/api/organizations"))
    renamed = Someone(ANA.id, "ana.ruiz@example.test", "Ana Ruiz-Ortega")
    ok(client.get("/api/organizations", headers=auth_header(renamed)))
    assert _users(client)[ANA.id] == {
        "id": ANA.id,
        "email": "ana.ruiz@example.test",
        "display_name": "Ana Ruiz-Ortega",
    }


def test_a_name_removed_in_supabase_is_removed_here(client):
    ok(client.get("/api/organizations"))
    ok(client.get("/api/organizations", headers=auth_header(Someone(ANA.id, ANA.email, None))))
    assert _users(client)[ANA.id]["display_name"] is None


def test_each_person_is_their_own_row(client, as_ben):
    ok(client.get("/api/organizations"))
    ok(client.get("/api/organizations", headers=as_ben))
    assert set(_users(client)) == {ANA.id, BEN.id}


@pytest.mark.parametrize(
    ("name", "shown", "expected_initials"),
    [
        ("Ana Ruiz", "Ana Ruiz", "AR"),
        ("Cher", "Cher", "C"),
        ("Mary Jo van Dyke", "Mary Jo van Dyke", "MD"),
        ("  Ana   Ruiz ", "Ana Ruiz", "AR"),
        ("émile zola", "émile zola", "ÉZ"),
        (None, "pat@example.test", "P"),
        ("   ", "pat@example.test", "P"),
    ],
)
def test_names_and_initials(name, shown, expected_initials):
    assert display_name("pat@example.test", name) == shown
    assert initials("pat@example.test", name) == expected_initials


def test_me_is_the_signed_in_person(client):
    assert ok(client.get("/api/me")) == {
        "id": ANA.id,
        "email": ANA.email,
        "name": "Ana Ruiz",
        "initials": "AR",
    }


def test_me_without_a_name_is_the_email(client):
    nameless = Someone("c0000000-0000-4000-8000-00000000000c", "nameless@example.test", None)
    me = ok(client.get("/api/me", headers=auth_header(nameless)))
    assert (me["name"], me["initials"]) == ("nameless@example.test", "N")
