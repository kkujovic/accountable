"""The backend's stand-in for Supabase Auth, in test mode only (U12).

It signs in a fixed set of test people with one test password and signs their tokens with a
key made when the app starts, held only in memory. The routes in `routers/testing.py` answer
in the shapes supabase-js reads (`@supabase/auth-js`: `token?grant_type=password`,
`token?grant_type=refresh_token`, `user`, `logout`), so the end-to-end tests and ui-check
sign in through the real client without a real password and without the internet.
"""

from __future__ import annotations

import time
import uuid
from dataclasses import dataclass
from typing import Any

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

from .auth import AUDIENCE, TrustedIssuer

ISSUER = "accountable-test-stand-in"
KEY_ID = "stand-in"
ALGORITHM = "ES256"
TEST_PASSWORD = "test-password"
ACCESS_TOKEN_SECONDS = 3600
# Refresh tokens carry their own audience, so the API never takes one as an access token.
REFRESH_AUDIENCE = "stand-in-refresh"


@dataclass(frozen=True)
class StandInPerson:
    id: str
    email: str
    display_name: str | None


TEST_PEOPLE = [
    StandInPerson("7e57e000-0000-4000-8000-000000000001", "riley@test.local", "Riley Tester"),
    StandInPerson("7e57e000-0000-4000-8000-000000000002", "sam@test.local", "Sam Second"),
    StandInPerson("7e57e000-0000-4000-8000-000000000003", "nameless@test.local", None),
]


def find_test_person(email: str) -> StandInPerson | None:
    wanted = email.strip().lower()
    return next((p for p in TEST_PEOPLE if p.email == wanted), None)


def _user(person: StandInPerson) -> dict[str, Any]:
    """A user in Supabase Auth's shape."""
    metadata = {"display_name": person.display_name} if person.display_name else {}
    return {
        "id": person.id,
        "aud": AUDIENCE,
        "role": AUDIENCE,
        "email": person.email,
        "app_metadata": {"provider": "email", "providers": ["email"]},
        "user_metadata": metadata,
        "created_at": "2026-01-01T00:00:00Z",
    }


class StandIn:
    def __init__(self) -> None:
        self._private_key = ec.generate_private_key(ec.SECP256R1())
        self.public_key = self._private_key.public_key()

    def trusted_issuer(self) -> TrustedIssuer:
        return TrustedIssuer(issuer=ISSUER, key_for=lambda _key_id: self.public_key)

    def jwks(self) -> dict[str, Any]:
        jwk = ECAlgorithm.to_jwk(self.public_key, as_dict=True)
        return {"keys": [{**jwk, "kid": KEY_ID, "alg": ALGORITHM, "use": "sig"}]}

    def _sign(self, claims: dict[str, Any]) -> str:
        return jwt.encode(claims, self._private_key, algorithm=ALGORITHM, headers={"kid": KEY_ID})

    def access_token(self, person: StandInPerson, expires_at: int) -> str:
        return self._sign(
            {
                "iss": ISSUER,
                "aud": AUDIENCE,
                "sub": person.id,
                "email": person.email,
                "role": AUDIENCE,
                "user_metadata": _user(person)["user_metadata"],
                "iat": int(time.time()),
                "exp": expires_at,
                "session_id": str(uuid.uuid4()),
            }
        )

    def session(self, person: StandInPerson) -> dict[str, Any]:
        expires_at = int(time.time()) + ACCESS_TOKEN_SECONDS
        refresh_token = self._sign(
            {"iss": ISSUER, "aud": REFRESH_AUDIENCE, "sub": person.id, "jti": str(uuid.uuid4())}
        )
        return {
            "access_token": self.access_token(person, expires_at),
            "token_type": "bearer",
            "expires_in": ACCESS_TOKEN_SECONDS,
            "expires_at": expires_at,
            "refresh_token": refresh_token,
            "user": _user(person),
        }

    def sign_in(self, email: str, password: str) -> dict[str, Any] | None:
        person = find_test_person(email)
        if person is None or password != TEST_PASSWORD:
            return None
        return self.session(person)

    def refresh(self, refresh_token: str) -> dict[str, Any] | None:
        try:
            claims = jwt.decode(
                refresh_token,
                self.public_key,
                algorithms=[ALGORITHM],
                audience=REFRESH_AUDIENCE,
                issuer=ISSUER,
            )
        except jwt.PyJWTError:
            return None
        person = next((p for p in TEST_PEOPLE if p.id == claims.get("sub")), None)
        return self.session(person) if person else None

    def user_for(self, access_token: str) -> dict[str, Any] | None:
        try:
            claims = jwt.decode(
                access_token, self.public_key, algorithms=[ALGORITHM], audience=AUDIENCE
            )
        except jwt.PyJWTError:
            return None
        person = next((p for p in TEST_PEOPLE if p.id == claims.get("sub")), None)
        return _user(person) if person else None
