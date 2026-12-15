"""The built frontend served from the API's server (R4, R5)."""

import pytest
from accountable.main import create_app
from conftest import ANA, auth_header, verifier_trusting_test_key
from fastapi.testclient import TestClient

INDEX = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def dist(tmp_path):
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text(INDEX)
    (folder / "assets" / "app-1234.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text("outside")
    return folder


def client_for(settings, dist_dir) -> TestClient:
    app = create_app(settings, verifier_trusting_test_key(), frontend_dist=dist_dir)
    return TestClient(app, headers=auth_header(ANA))


@pytest.mark.parametrize("path", ["/", "/deals/3", "/organizations", "/nowhere/at/all"])
def test_any_page_address_gets_the_app(settings, dist, path):
    with client_for(settings, dist) as client:
        response = client.get(path)

    assert response.status_code == 200
    assert response.text == INDEX
    assert response.headers["cache-control"] == "no-cache"


def test_an_asset_is_served_as_itself(settings, dist):
    with client_for(settings, dist) as client:
        response = client.get("/assets/app-1234.js")

    assert response.text == "console.log('app')"
    assert "javascript" in response.headers["content-type"]


def test_a_file_outside_the_build_is_not_served(settings, dist):
    with client_for(settings, dist) as client:
        response = client.get("/assets/../../secret.txt")

    assert response.text != "outside"


@pytest.mark.parametrize("method", ["get", "post", "delete"])
def test_an_unknown_api_path_is_a_json_404(settings, dist, method):
    with client_for(settings, dist) as client:
        response = getattr(client, method)("/api/nothing")

    assert response.status_code == 404
    assert response.json() == {"detail": "Not found"}


def test_a_write_to_a_page_address_is_a_404(settings, dist):
    with client_for(settings, dist) as client:
        assert client.post("/deals/3").status_code == 404


def test_the_api_still_answers(settings, dist):
    with client_for(settings, dist) as client:
        assert client.get("/api/health").json() == {"status": "ok"}
        assert client.get("/api/organizations").status_code == 200


def test_without_a_build_nothing_is_mounted(settings, tmp_path):
    with client_for(settings, tmp_path / "missing") as client:
        assert client.get("/deals/3").status_code == 404
        assert client.get("/api/health").status_code == 200
