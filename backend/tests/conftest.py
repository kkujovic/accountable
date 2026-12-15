"""Every test gets a fresh, migrated database in tmp_path, a frozen clock and a signed-in
client. Tokens are signed by a key made once per test session, never fetched (R9)."""

from __future__ import annotations

import os
import time
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import jwt
import pytest
from accountable import config as config_module
from cryptography.hazmat.primitives.asymmetric import ec

# The tests never read the repo's settings file or reach Supabase, whatever it holds (R9).
config_module.DOTENV_PATH = Path(__file__).parent / "no-such-settings-file"
for _name in ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "ACCOUNTABLE_TEST_MODE"):
    os.environ.pop(_name, None)

from accountable import clock as clock_module
from accountable.auth import TokenVerifier, TrustedIssuer
from accountable.config import Settings
from accountable.main import create_app
from fastapi.testclient import TestClient

# A Friday, as in the mockups.
DEFAULT_NOW = datetime(2026, 12, 11, 12, 0)  # local time
LOCAL = "http://localhost"

TEST_ISSUER = "https://tests.supabase.test/auth/v1"
TEST_KEY_ID = "test-key"
_TEST_KEY = ec.generate_private_key(ec.SECP256R1())


@dataclass(frozen=True)
class Someone:
    id: str
    email: str
    display_name: str | None


ANA = Someone("a0000000-0000-4000-8000-00000000000a", "ana@example.test", "Ana Ruiz")
BEN = Someone("b0000000-0000-4000-8000-00000000000b", "ben@example.test", "Ben Ode")


def sign_token(person: Someone = ANA, key: Any = _TEST_KEY, **claims: Any) -> str:
    """A token like Supabase's, signed by the tests' key unless another is given."""
    body = {
        "iss": TEST_ISSUER,
        "aud": "authenticated",
        "sub": person.id,
        "email": person.email,
        "user_metadata": {"display_name": person.display_name} if person.display_name else {},
        "exp": int(time.time()) + 3600,
        **claims,
    }
    return jwt.encode(body, key, algorithm="ES256", headers={"kid": TEST_KEY_ID})


def auth_header(person: Someone = ANA, **claims: Any) -> dict[str, str]:
    return {"Authorization": f"Bearer {sign_token(person, **claims)}"}


def verifier_trusting_test_key() -> TokenVerifier:
    return TokenVerifier(
        [TrustedIssuer(issuer=TEST_ISSUER, key_for=lambda _kid: _TEST_KEY.public_key())]
    )


def make_settings(db_path: Path, **fields: Any) -> Settings:
    """Settings as outside test mode, with made-up Supabase settings that are never used."""
    values: dict[str, Any] = {
        "seed_new_database": False,
        "supabase_url": "https://tests.supabase.test",
        "supabase_publishable_key": "tests-publishable-key",
        **fields,
    }
    return Settings(db_path=db_path, **values)


def signed_in_client(settings: Settings, person: Someone = ANA) -> TestClient:
    """A client for an app that trusts the tests' key, sending a token for `person`."""
    return TestClient(
        create_app(settings, token_verifier=verifier_trusting_test_key()),
        base_url=LOCAL,
        headers=auth_header(person),
    )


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
    return make_settings(tmp_path / "test.db")


@pytest.fixture
def client(settings):
    with signed_in_client(settings) as c:
        yield c


@pytest.fixture
def as_ben() -> dict[str, str]:
    """Headers for a second person, for "last changed by" (U7)."""
    return auth_header(BEN)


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
