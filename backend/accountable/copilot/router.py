"""The Copilot's two routes: whether it has a key, GET /copilot, and the model's next reply,
POST /copilot/reply (Z24 to Z27). The browser does the lookups and the changes itself."""

from fastapi import APIRouter, HTTPException

from accountable import api
from accountable.copilot import instructions, openrouter, schemas, settings

router = APIRouter(prefix="/copilot")


@router.get("")
def readiness() -> schemas.Readiness:
    return schemas.Readiness(ready=settings.load().key is not None)


@router.post("/reply")
async def reply(body: schemas.Conversation, today: api.Today) -> schemas.Reply:
    """Async, so a slow model holds up no thread that other requests need."""
    try:
        return await openrouter.ask(settings.load(), instructions.for_day(today), body.messages)
    except openrouter.Failure as failure:
        # Always a 503, whatever OpenRouter gave: a 401 passed on would sign the person out.
        raise HTTPException(503, failure.words) from None
