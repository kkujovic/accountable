"""The FastAPI app."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .config import Settings
from .db import make_engine
from .migrate import drop_everything, upgrade_to_head
from .seed.loader import seed_if_available

# The API answers only requests addressed to this computer, so a web page can't reach it
# through DNS rebinding (a hostname of its own that resolves to 127.0.0.1).
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
from .routers import activities, contacts, dashboard, deals, meta, organizations, pipeline, summary


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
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
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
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
