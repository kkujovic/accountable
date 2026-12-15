"""Test-only endpoints. Mounted only when ACCOUNTABLE_TEST_MODE=1 (Risk 8, U12).

They need no token: the stand-in's sign-in can't ask for the token it hands out (U5).
"""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Body, Request, Response
from fastapi.responses import JSONResponse

from ..auth import bearer_token
from ..auth_stand_in import StandIn
from ..seed.loader import reset

router = APIRouter(prefix="/test", tags=["testing"])

# Where supabase-js sends its requests: the URL GET /config gives, plus its own /auth/v1.
AUTH = "/auth/auth/v1"


@router.post("/reset", status_code=204)
def reset_database(request: Request):
    reset(request.app.state.engine)
    return Response(status_code=204)


def _stand_in(request: Request) -> StandIn:
    return request.app.state.stand_in


def _auth_error(status: int, code: str, message: str) -> JSONResponse:
    # supabase-js reads `error_code` (and `code`) as the error's code, and `msg` as its message.
    return JSONResponse(
        status_code=status, content={"code": code, "error_code": code, "msg": message}
    )


@router.post(AUTH + "/token")
def token(
    request: Request,
    grant_type: Literal["password", "refresh_token"],
    body: Annotated[dict[str, Any], Body()],
):
    if grant_type == "password":
        session = _stand_in(request).sign_in(
            str(body.get("email", "")), str(body.get("password", ""))
        )
        if session is None:
            return _auth_error(400, "invalid_credentials", "Invalid login credentials")
        return session
    session = _stand_in(request).refresh(str(body.get("refresh_token", "")))
    if session is None:
        return _auth_error(400, "refresh_token_not_found", "Invalid Refresh Token")
    return session


@router.get(AUTH + "/user")
def user(request: Request):
    token_text = bearer_token(request)
    found = _stand_in(request).user_for(token_text) if token_text else None
    if found is None:
        return _auth_error(401, "bad_jwt", "Invalid token")
    return found


@router.post(AUTH + "/logout", status_code=204)
def logout():
    return Response(status_code=204)


@router.get(AUTH + "/.well-known/jwks.json")
def jwks(request: Request):
    return _stand_in(request).jwks()
