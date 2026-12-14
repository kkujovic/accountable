"""Every test gets a fresh, migrated database in tmp_path and a frozen clock."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from accountable import clock as clock_module
from accountable.config import Settings
from accountable.main import create_app

# A Friday, as in the mockups.
DEFAULT_NOW = datetime(2026, 12, 11, 12, 0)  # local time
# The API answers only requests for localhost (DNS rebinding), so the tests use it too.
LOCAL = "http://localhost"


class Clock:
    def set(self, moment: datetime) -> None:
        """Freeze at a local time."""
        clock_module.freeze(moment)

    def set_date(self, day: date, hour: int = 12) -> None:
        clock_module.freeze(datetime(day.year, day.month, day.day, hour))

    @property
    def today(self) -> date:
        return clock_module.today()

    def days(self, n: int) -> str:
        """Today plus n days, as YYYY-MM-DD."""
        return (clock_module.today() + timedelta(days=n)).isoformat()

    def iso_now(self, minutes: int = 0) -> str:
        return (clock_module.now_utc() + timedelta(minutes=minutes)).isoformat()


@pytest.fixture(autouse=True)
def clock():
    clock_module.freeze(DEFAULT_NOW)
    yield Clock()
    clock_module.freeze(None)


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(db_path=tmp_path / "test.db", test_mode=False, seed_new_database=False)


@pytest.fixture
def client(settings):
    with TestClient(create_app(settings), base_url=LOCAL) as c:
        yield c


@pytest.fixture
def engine(client):
    return client.app.state.engine


def ok(response, status: int = 200) -> Any:
    assert response.status_code == status, response.text
    return response.json() if response.content else None


class Factory:
    """Makes records through the API, with sensible defaults."""

    def __init__(self, client: TestClient):
        self.client = client
        self._n = 0

    def _next(self) -> int:
        self._n += 1
        return self._n

    def org(self, **fields) -> dict:
        body = {"name": f"Org {self._next()}", **fields}
        return ok(self.client.post("/api/organizations", json=body), 201)

    def contact(self, **fields) -> dict:
        n = self._next()
        body = {"first_name": "Pat", "last_name": f"Person{n}", **fields}
        return ok(self.client.post("/api/contacts", json=body), 201)

    def deal(self, **fields) -> dict:
        if "organization_id" not in fields:
            fields["organization_id"] = self.org()["id"]
        body = {
            "name": f"Deal {self._next()}",
            "stage": "new",
            "value_cents": 1_000_000,
            "close_date": (clock_module.today() + timedelta(days=30)).isoformat(),
            **fields,
        }
        return ok(self.client.post("/api/deals", json=body), 201)

    def activity(self, **fields) -> dict:
        body = {
            "type": "note",
            "description": "Something happened",
            "occurred_at": clock_module.now_utc().isoformat(),
            **fields,
        }
        return ok(self.client.post("/api/activities", json=body), 201)


@pytest.fixture
def make(client) -> Factory:
    return Factory(client)
