"""The top bar's search (F2-F4, Concern 19)."""

import pytest
from accountable.services.search import search_query
from conftest import ok
from sqlalchemy.dialects import postgresql


def find(client, q: str) -> dict:
    return ok(client.get("/api/search", params={"q": q}))


def names(results: dict, group: str) -> list[str]:
    return [hit["name"] for hit in results[group]]


def test_finds_each_kind_by_part_of_its_name_in_another_case(client, make):
    org = make.org(name="Harbor Analytics", industry="Data")
    ines = make.contact(first_name="Ines", last_name="Duarte", organization_id=org["id"])
    deal = make.deal(name="Harbor data platform", organization_id=org["id"], stage="proposal")

    assert find(client, "ANALYT") == {
        "organizations": [{"id": org["id"], "name": "Harbor Analytics", "industry": "Data"}],
        "contacts": [],
        "deals": [],
    }
    results = find(client, "hArBoR")
    assert names(results, "organizations") == ["Harbor Analytics"]
    assert results["deals"] == [
        {
            "id": deal["id"],
            "name": "Harbor data platform",
            "organization_name": "Harbor Analytics",
            "stage": "proposal",
        }
    ]
    assert find(client, "duar")["contacts"] == [
        {
            "id": ines["id"],
            "name": "Ines Duarte",
            "organization_name": "Harbor Analytics",
        }
    ]


@pytest.mark.parametrize("q", ["ine", "DUARTE", "s du", "Ines Duarte"])
def test_a_contact_is_found_by_first_last_or_full_name(client, make, q):
    make.contact(first_name="Ines", last_name="Duarte")
    make.contact(first_name="Omar", last_name="Quist")

    assert names(find(client, q), "contacts") == ["Ines Duarte"]


def test_a_contact_with_no_organization_has_none(client, make):
    make.contact(first_name="Solo", last_name="Trader")

    assert find(client, "solo")["contacts"][0]["organization_name"] is None


@pytest.mark.parametrize(("stored", "typed"), [("Émile Zola", "émile"), ("émile zola", "ÉMILE")])
def test_accented_letters_match_in_either_case(client, make, stored, typed):
    make.org(name=stored)

    assert names(find(client, typed), "organizations") == [stored]


@pytest.mark.parametrize(("q", "found"), [("50%", ["50% off"]), ("a_b", ["a_b"]), ("\\", ["x\\y"])])
def test_wildcards_match_only_themselves(client, make, q, found):
    for name in ["50% off", "500 off", "a_b", "axb", "x\\y"]:
        make.org(name=name)

    assert names(find(client, q), "organizations") == found


def test_spaces_at_either_end_are_ignored(client, make):
    make.org(name="Tidewater Ports")

    assert names(find(client, "  tide  "), "organizations") == ["Tidewater Ports"]


@pytest.mark.parametrize("q", ["", "   ", "x" * 101])
def test_an_empty_or_too_long_search_is_refused(client, q):
    assert client.get("/api/search", params={"q": q}).status_code == 422


def test_a_search_of_100_characters_is_allowed(client):
    assert find(client, "x" * 100) == {"organizations": [], "contacts": [], "deals": []}


def test_a_missing_search_is_refused(client):
    assert client.get("/api/search").status_code == 422


def test_at_most_five_a_group_starting_with_the_search_first_then_alphabetical(client, make):
    for name in [
        "Zeta Bank",
        "Alpha Bank",
        "Bank of Mars",
        "Beta Bank",
        "bank of Avalon",
        "Gamma Bank",
    ]:
        make.org(name=name)

    assert names(find(client, "bank"), "organizations") == [
        "bank of Avalon",
        "Bank of Mars",
        "Alpha Bank",
        "Beta Bank",
        "Gamma Bank",
    ]


def test_a_contact_whose_last_name_starts_with_the_search_comes_first(client, make):
    make.contact(first_name="Anna", last_name="Berg")
    make.contact(first_name="Bea", last_name="Lund")
    make.contact(first_name="Cara", last_name="Lindberg")

    assert names(find(client, "berg"), "contacts") == ["Anna Berg", "Cara Lindberg"]
    assert names(find(client, "l"), "contacts") == ["Bea Lund", "Cara Lindberg"]


def test_a_token_is_needed(settings):
    from accountable.main import create_app
    from conftest import verifier_trusting_test_key
    from fastapi.testclient import TestClient

    with TestClient(create_app(settings, verifier_trusting_test_key())) as anonymous:
        assert anonymous.get("/api/search", params={"q": "a"}).status_code == 401


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_the_query_compiled_for_postgres_folds_case_escapes_and_orders_by_code_point(kind):
    sql = str(search_query(kind, "50%", "postgresql").compile(dialect=postgresql.dialect()))

    assert "lower(" in sql
    assert "ESCAPE '\\\\'" in sql or "ESCAPE '\\'" in sql
    assert 'COLLATE "C"' in sql


def test_sqlite_orders_without_a_collation():
    from sqlalchemy.dialects import sqlite

    sql = str(search_query("deals", "a", "sqlite").compile(dialect=sqlite.dialect()))

    assert "COLLATE" not in sql
