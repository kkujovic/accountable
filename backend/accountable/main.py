"""The FastAPI app.

Every route under /api needs a valid token (U5) except /health, /config and, in test mode only,
the test routes. The API sends no CORS headers, so other sites' pages can't call it (R8).
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import APIRouter, Depends, FastAPI

from .auth import TokenVerifier, current_person, make_verifier
from .config import Settings
from .db import make_engine
from .frontend_files import FRONTEND_DIST, mount_frontend
from .local_date import LocalDateMiddleware
from .migrate import drop_everything, upgrade_to_head
from .routers import (
    accounts,
    activities,
    contacts,
    dashboard,
    deals,
    meta,
    organizations,
    pipeline,
    search,
    summary,
)
from .seed.loader import seed_if_available

SIGNED_IN_ROUTERS = (
    meta,
    organizations,
    contacts,
    deals,
    pipeline,
    activities,
    dashboard,
    summary,
    search,
)


def _include_test_routes(app: FastAPI, api: APIRouter) -> None:
    from .auth_stand_in import StandIn
    from .routers import testing

    stand_in = StandIn()
    app.state.stand_in = stand_in
    app.state.token_verifier = app.state.token_verifier.also_trusting(stand_in.trusted_issuer())
    api.include_router(testing.router)


def create_app(
    settings: Settings | None = None,
    token_verifier: TokenVerifier | None = None,
    frontend_dist: Path | None = FRONTEND_DIST,
):
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        settings.require_supabase()
        engine = make_engine(settings)  # creates data/ if missing
        was_new = upgrade_to_head(engine)
        if was_new and settings.seed_new_database:
            try:
                seed_if_available(engine)
            except Exception:
                # Leave it empty again, so the next start counts it as new and seeds it (S1).
                drop_everything(engine)
                engine.dispose()
                raise
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.add_middleware(LocalDateMiddleware)
    app.state.settings = settings
    app.state.token_verifier = token_verifier or make_verifier(settings)

    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict:
        return {"status": "ok"}

    api.include_router(accounts.router)
    signed_in = APIRouter(dependencies=[Depends(current_person)])
    for module in SIGNED_IN_ROUTERS:
        signed_in.include_router(module.router)
    api.include_router(signed_in)
    if settings.test_mode:
        _include_test_routes(app, api)
    app.include_router(api)
    if frontend_dist is not None:
        mount_frontend(app, frontend_dist)
    return app


app = create_app()
