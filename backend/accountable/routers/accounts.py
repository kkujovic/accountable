from fastapi import APIRouter, Request

from ..auth import CurrentPerson
from ..config import STAND_IN_PUBLISHABLE_KEY, STAND_IN_URL, Settings
from ..models.people import ConfigOut, MeOut
from ..services import people

router = APIRouter(tags=["accounts"])


@router.get("/config", response_model=ConfigOut)
def config(request: Request):
    """No token needed: the browser signs in with this (Concern 17)."""
    settings: Settings = request.app.state.settings
    if settings.test_mode:
        return {"supabase_url": STAND_IN_URL, "supabase_publishable_key": STAND_IN_PUBLISHABLE_KEY}
    return {
        "supabase_url": settings.supabase_url,
        "supabase_publishable_key": settings.supabase_publishable_key,
    }


@router.get("/me", response_model=MeOut)
def me(person: CurrentPerson):
    return people.me_out(person)
