"""Shared pieces for request and response models, and the API's error shape."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import HTTPException
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field


def _blank_to_none(value: Any) -> Any:
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _strip(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value


# Optional text: blank strings become null.
OptionalText = Annotated[str | None, BeforeValidator(_blank_to_none)]
# Required text: trimmed, at least one character.
RequiredText = Annotated[str, BeforeValidator(_strip), Field(min_length=1)]
Cents = Annotated[int, Field(ge=0)]
Probability = Annotated[int, Field(ge=0, le=100)]


class ApiModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{what} not found")


def field_error(field: str, message: str) -> HTTPException:
    """A 422 in FastAPI's own validation shape, so the frontend maps it onto the field (G5)."""
    return HTTPException(
        status_code=422,
        detail=[{"loc": ["body", field], "msg": message, "type": "value_error"}],
    )
