"""A save is committed before its response goes out (G2, P6, H8)."""

import sqlite3

from accountable.main import create_app
from conftest import LOCAL, auth_header, verifier_trusting_test_key
from fastapi.testclient import TestClient


def test_a_save_is_in_the_database_when_its_response_starts(settings):
    app = create_app(settings, token_verifier=verifier_trusting_test_key())
    seen: list[int] = []

    async def watching(scope, receive, send):
        async def send_and_look(message):
            if message["type"] == "http.response.start" and scope["method"] == "POST":
                # A second connection, as the browser's next request would use.
                with sqlite3.connect(settings.db_path) as other:
                    seen.append(other.execute("SELECT count(*) FROM organizations").fetchone()[0])
            await send(message)

        await app(scope, receive, send_and_look)

    with TestClient(watching, base_url=LOCAL, headers=auth_header()) as client:
        assert client.post("/api/organizations", json={"name": "Committed Ltd"}).status_code == 201
    assert seen == [1]


def test_a_failed_save_leaves_nothing_behind(client, make):
    deal = make.deal()
    # The PATCH passes the model's checks, then the service refuses it: nothing is written.
    r = client.patch(
        f"/api/deals/{deal['id']}", json={"name": "Renamed", "lost_reason": "Not lost"}
    )
    assert r.status_code == 422
    assert client.get(f"/api/deals/{deal['id']}").json()["name"] == deal["name"]
