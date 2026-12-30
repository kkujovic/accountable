"""One request to OpenRouter's chat completions, and what each failure is called in the panel (Z24 to Z27).

It uses no tool itself, and nothing here reads or changes a record. The log keeps only that a
request failed and how, never the key or the text.
"""

import asyncio
import json
import logging
from typing import Any

import httpx
from pydantic import BaseModel, Field, ValidationError

from accountable import db
from accountable.copilot import schemas
from accountable.copilot.settings import Settings

LIMIT_SECONDS = 60
# Read by the browser too, which checks what the model asks for against it.
TOOLS = json.loads((db.ROOT / "shared" / "copilot-tools.json").read_text())["tools"]

NO_KEY = "The Copilot needs an OpenRouter key. Add OPENROUTER_API_KEY to the app's settings and restart it."
REFUSED_KEY = "OpenRouter refused the key. Check OPENROUTER_API_KEY in the app's settings."
NO_CREDIT = "The OpenRouter account has no credit left for this."
LIMIT_REACHED = "OpenRouter's limit has been reached. Wait a minute and try again. Free models also have a daily limit."
NO_MODEL = "No model is available for the Copilot right now. Try again later, or choose another in OPENROUTER_MODEL."
UNREACHABLE = "Can't reach OpenRouter. Try again in a moment."
UNUSABLE = "The Copilot couldn't answer that. Try again, or ask it another way."

_BY_STATUS = {401: REFUSED_KEY, 402: NO_CREDIT, 404: NO_MODEL, 408: UNREACHABLE, 429: LIMIT_REACHED, 503: NO_MODEL}
_MODERATED = {"content_policy_violation", "refusal"}

log = logging.getLogger(__name__)


class Failure(Exception):
    """Why there's no reply, in the panel's words."""

    def __init__(self, words: str) -> None:
        super().__init__(words)
        self.words = words


class _Function(BaseModel):
    name: str
    arguments: str = ""


class _ToolCall(BaseModel):
    id: str
    function: _Function


class _Message(BaseModel):
    content: str | None = None
    tool_calls: list[_ToolCall] | None = None


class _Choice(BaseModel):
    message: _Message


class _Completion(BaseModel):
    choices: list[_Choice] = Field(min_length=1)


async def ask(settings: Settings, instructions: str, messages: list[schemas.Message]) -> schemas.Reply:
    """The model's next reply to the conversation, or a Failure."""
    if settings.key is None:
        raise Failure(NO_KEY)
    # A header can't carry it otherwise, and the error would repeat it.
    if not (settings.key.isascii() and settings.key.isprintable()):
        raise Failure(REFUSED_KEY)
    body = {
        "model": settings.model,
        "messages": [{"role": "system", "content": instructions}, *map(_sent, messages)],
        "tools": [{"type": "function", "function": tool} for tool in TOOLS],
        # Only models that can use tools.
        "provider": {"require_parameters": True},
    }
    response = await _post(settings, body)
    return _read(response)


def _sent(message: schemas.Message) -> dict[str, Any]:
    """A message as OpenRouter takes it."""
    if message.role == "tool":
        return {"role": "tool", "tool_call_id": message.call_id, "content": message.text}
    if not message.calls:
        return {"role": message.role, "content": message.text}
    return {
        "role": message.role,
        "content": message.text or None,
        "tool_calls": [
            {"id": call.id, "type": "function", "function": {"name": call.name, "arguments": call.arguments}}
            for call in message.calls
        ],
    }


async def _post(settings: Settings, body: dict[str, Any]) -> httpx.Response:
    if settings.address is None:
        raise _failed(UNREACHABLE, "ACCOUNTABLE_OPENROUTER_URL isn't an address on this computer")
    try:
        # One limit on the whole request. httpx's own starts again with every byte, and
        # OpenRouter can send blank space to keep a slow request open.
        async with asyncio.timeout(LIMIT_SECONDS):
            # A proxy set for this computer's traffic mustn't take the tests' requests to their stand-in.
            async with httpx.AsyncClient(timeout=None, trust_env=not settings.on_this_computer) as client:
                return await client.post(
                    f"{settings.address}/chat/completions",
                    headers={"Authorization": f"Bearer {settings.key}"},
                    json=body,
                )
    except TimeoutError:
        raise _failed(UNREACHABLE, "no reply in time") from None
    except httpx.HTTPError as error:
        raise _failed(UNREACHABLE, type(error).__name__) from None


def _failed(words: str, why: object) -> Failure:
    log.warning("The Copilot's request to OpenRouter failed: %s", why)
    return Failure(words)


def _read(response: httpx.Response) -> schemas.Reply:
    data = _json(response)
    if response.status_code != 200:
        raise _failed(_words(response.status_code, data), response.status_code)
    # OpenRouter also sends an error inside a 200, once the model has started.
    error = _error_in(data)
    if error is not None:
        code = error.get("code")
        words = _words(code, {"error": error}) if isinstance(code, int) else UNREACHABLE
        raise _failed(words, f"an error in the reply, {code if isinstance(code, int) else 'with no number'}")
    try:
        message = _Completion.model_validate(data).choices[0].message
    except ValidationError:
        raise _failed(UNUSABLE, "a reply that can't be read") from None
    reply = schemas.Reply(
        text=_plain(message.content or ""),
        calls=[
            schemas.Call(id=_plain(call.id), name=_plain(call.function.name), arguments=_plain(call.function.arguments))
            for call in message.tool_calls or []
        ],
    )
    if not reply.text.strip() and not reply.calls:
        raise _failed(UNUSABLE, "an empty reply")
    return reply


def _json(response: httpx.Response) -> Any:
    try:
        return response.json()
    except ValueError:
        return None


def _error_in(data: Any) -> dict[str, Any] | None:
    """The error in a 200: at the top, or on the reply's one choice."""
    if not isinstance(data, dict):
        return None
    choices = data.get("choices")
    choice = choices[0] if isinstance(choices, list) and choices and isinstance(choices[0], dict) else {}
    error = data.get("error") or choice.get("error")
    if not error and choice.get("finish_reason") != "error":
        return None
    return error if isinstance(error, dict) else {}


def _words(status: int, data: Any) -> str:
    if status == 403:
        return _forbidden(data)
    if status in _BY_STATUS:
        return _BY_STATUS[status]
    return UNUSABLE if 400 <= status < 500 else UNREACHABLE


def _forbidden(data: Any) -> str:
    """A 403 is the key's spending limit, a question the model's provider won't take, or the key itself."""
    error = data.get("error") if isinstance(data, dict) else None
    metadata = error.get("metadata") if isinstance(error, dict) else None
    if not isinstance(metadata, dict):
        return REFUSED_KEY
    if metadata.get("limit_source"):
        return NO_CREDIT
    moderated = metadata.get("error_type") in _MODERATED or "flagged_input" in metadata
    return UNUSABLE if moderated else REFUSED_KEY


def _plain(text: str) -> str:
    """The model's text with nothing that can't be sent on: half a two-part character, or a NUL."""
    return text.encode("utf-8", "replace").decode("utf-8").replace("\x00", "")
