"""Checking access tokens and finding the person making the request (U5, Concern 17).

A token passes when it's signed by a key of an issuer we trust, hasn't expired and is for the
`authenticated` audience. The person is the token's subject, never anything in the request.
The issuer we trust is the Supabase project in SUPABASE_URL, whose public keys are fetched
once and cached; in test mode, also the backend's own stand-in (U12).
"""

from __future__ import annotations

import logging
from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, Request

from .config import Settings
from .db import DbConnection
from .services import people

logger = logging.getLogger(__name__)

AUDIENCE = "authenticated"
# Supabase's asymmetric signing keys. The legacy shared secret (HS256) is never accepted.
ALGORITHMS = ["ES256", "RS256"]
REQUIRED_CLAIMS = ["exp", "sub", "aud", "iss"]


@dataclass(frozen=True)
class Person:
    id: str
    email: str
    display_name: str | None


@dataclass(frozen=True)
class TrustedIssuer:
    """An issuer whose tokens we accept, and how to find its key for a key id."""

    issuer: str
    key_for: Callable[[str | None], Any]


class TokenRefused(Exception):
    pass


class TokenVerifier:
    def __init__(self, trusted: list[TrustedIssuer]) -> None:
        self._trusted = {t.issuer: t for t in trusted}

    def also_trusting(self, issuer: TrustedIssuer) -> TokenVerifier:
        return TokenVerifier([*self._trusted.values(), issuer])

    def verify(self, token: str) -> Person:
        try:
            claims = self._checked_claims(token)
        except jwt.PyJWTError as error:
            raise TokenRefused(str(error)) from error
        return _person_from(claims)

    def _checked_claims(self, token: str) -> dict[str, Any]:
        issuer = jwt.decode(token, options={"verify_signature": False}).get("iss")
        trusted = self._trusted.get(issuer) if isinstance(issuer, str) else None
        if trusted is None:
            raise TokenRefused("Token from an issuer we don't trust")
        key_id = jwt.get_unverified_header(token).get("kid")
        key = trusted.key_for(key_id if isinstance(key_id, str) else None)
        return jwt.decode(
            token,
            key,
            algorithms=ALGORITHMS,
            audience=AUDIENCE,
            issuer=trusted.issuer,
            options={"require": REQUIRED_CLAIMS},
        )


def _person_from(claims: dict[str, Any]) -> Person:
    email = claims.get("email")
    if not isinstance(email, str) or not email:
        raise TokenRefused("Token has no email")
    metadata = claims.get("user_metadata") or {}
    name = metadata.get("display_name") if isinstance(metadata, dict) else None
    return Person(
        id=str(claims["sub"]), email=email, display_name=name if isinstance(name, str) else None
    )


def supabase_issuer(supabase_url: str) -> TrustedIssuer:
    jwks_url = f"{supabase_url}/auth/v1/.well-known/jwks.json"
    # Caches the keys, and fetches again only for a key id it hasn't seen.
    client = jwt.PyJWKClient(jwks_url, cache_keys=True)

    def key_for(key_id: str | None) -> Any:
        if key_id is None:
            raise TokenRefused("Token has no key id")
        try:
            return client.get_signing_key(key_id).key
        except jwt.PyJWKClientError as error:
            logger.warning("Couldn't get Supabase's signing key from %s: %s", jwks_url, error)
            raise TokenRefused("Unknown signing key") from error

    return TrustedIssuer(issuer=f"{supabase_url}/auth/v1", key_for=key_for)


def make_verifier(settings: Settings) -> TokenVerifier:
    if settings.test_mode or not settings.supabase_url:
        return TokenVerifier([])
    return TokenVerifier([supabase_issuer(settings.supabase_url)])


def bearer_token(request: Request) -> str | None:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


def _refused() -> HTTPException:
    return HTTPException(
        status_code=401, detail="Sign in to continue", headers={"WWW-Authenticate": "Bearer"}
    )


def current_person(request: Request, conn: DbConnection) -> Person:
    """The signed-in person, kept up to date in `users` (U11). 401 without a valid token."""
    token = bearer_token(request)
    if token is None:
        raise _refused()
    verifier: TokenVerifier = request.app.state.token_verifier
    try:
        person = verifier.verify(token)
    except TokenRefused as error:
        raise _refused() from error
    people.keep_up_to_date(conn, person)
    return person


CurrentPerson = Annotated[Person, Depends(current_person)]
