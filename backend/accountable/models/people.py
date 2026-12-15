from __future__ import annotations

from pydantic import BaseModel


class PersonOut(BaseModel):
    """A person as records show them: who added or last changed it (U6, U8)."""

    id: str
    name: str
    initials: str


class MeOut(PersonOut):
    email: str


class ConfigOut(BaseModel):
    """What the browser signs in with (Concern 17). Never anything secret (R1)."""

    supabase_url: str
    supabase_publishable_key: str
