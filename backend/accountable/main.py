"""The FastAPI app."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from .config import Settings
from .db import make_engine
from .migrate import upgrade_to_head
from .seed.loader import seed_if_available
from .routers import activities, contacts, dashboard, deals, meta, organizations, pipeline, summary


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        engine = make_engine(settings)  # creates data/ if missing
        was_new = upgrade_to_head(engine)
        if was_new and settings.seed_new_database:
            seed_if_available(engine)
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.settings = settings

    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict:
        return {"status": "ok"}

    for module in (meta, organizations, contacts, deals, pipeline, activities, dashboard, summary):
        api.include_router(module.router)
    if settings.test_mode:
        from .routers import testing

        api.include_router(testing.router)
    app.include_router(api)
    return app


app = create_app()
