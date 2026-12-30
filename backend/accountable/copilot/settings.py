"""The Copilot's key and model (C12), read from the environment for each request.

They're apart from accountable/settings.py because they don't decide which copy runs.
"""

import os
from dataclasses import dataclass, field

import httpx

from accountable import auth

DEFAULT_MODEL = "openrouter/free"
OPENROUTER = "https://openrouter.ai/api/v1"
# Only the tests set it, to reach their stand-in.
OVERRIDE = "ACCOUNTABLE_OPENROUTER_URL"


@dataclass(frozen=True)
class Settings:
    key: str | None = field(repr=False)
    """None without one, or with a blank one."""
    model: str
    address: str | None
    """Where OpenRouter's API is, or None if the override points off this computer."""

    @property
    def on_this_computer(self) -> bool:
        return self.address is not None and self.address != OPENROUTER


def load() -> Settings:
    return Settings(
        key=_set("OPENROUTER_API_KEY"),
        model=_set("OPENROUTER_MODEL") or DEFAULT_MODEL,
        address=_address(),
    )


def _set(name: str) -> str | None:
    return os.environ.get(name, "").strip() or None


def _address() -> str | None:
    """OpenRouter's, unless overridden with an address on this computer, so a stray setting
    can't send the key anywhere else."""
    override = _set(OVERRIDE)
    if override is None:
        return OPENROUTER
    try:
        url = httpx.URL(override)
    except httpx.InvalidURL:
        return None
    local = url.scheme in ("http", "https") and url.host in auth.LOCAL_HOSTS
    return override.rstrip("/") if local else None
