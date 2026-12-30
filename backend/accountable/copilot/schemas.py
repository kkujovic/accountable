"""The Copilot's request and reply models."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

from accountable import api

MAX_MESSAGES = 100
MAX_CHARACTERS = 400_000
TOO_LONG = "This conversation is too long. Start a new one."

FIELD_MESSAGES = {"messages": TOO_LONG}


class Call(api.Request):
    """A tool the model asked for, with its arguments as the text the model wrote."""

    id: str
    name: str
    arguments: str


class Message(api.Request):
    """One from the person, from the model, or from a tool with what came of a call. Never from
    the system, so a request can't replace the instructions the backend adds."""

    role: Literal["user", "assistant", "tool"]
    text: str = ""
    calls: list[Call] = Field(default_factory=list)
    call_id: str | None = None

    @property
    def characters(self) -> int:
        calls = sum(len(call.id) + len(call.name) + len(call.arguments) for call in self.calls)
        return len(self.text) + len(self.call_id or "") + calls


class Conversation(api.Request):
    """The messages so far, oldest first."""

    messages: Annotated[list[Message], Field(min_length=1, max_length=MAX_MESSAGES)]

    @model_validator(mode="after")
    def _short_enough(self) -> "Conversation":
        if sum(message.characters for message in self.messages) > MAX_CHARACTERS:
            raise ValueError(TOO_LONG)
        return self


class Readiness(BaseModel):
    ready: bool


class Reply(BaseModel):
    """The model's words, which can be blank, and the tools it asks for."""

    text: str
    calls: list[Call]
