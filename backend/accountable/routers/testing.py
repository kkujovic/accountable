"""Test-only endpoints. Mounted only when ACCOUNTABLE_TEST_MODE=1 (Risk 8)."""

from fastapi import APIRouter, Request, Response

from ..seed.loader import reset

router = APIRouter(prefix="/test", tags=["testing"])


@router.post("/reset", status_code=204)
def reset_database(request: Request):
    reset(request.app.state.engine)
    return Response(status_code=204)
