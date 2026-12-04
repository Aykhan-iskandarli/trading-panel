"""FastAPI app.  Run from backend/:  py -3 -m uvicorn api.main:app --reload --port 8001

On startup the live feed begins (OANDA price stream + minute auto sync); MARKET_LIVE=0 turns it off.
"""
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from market.config import cors_origins
from market.live import autosync, hub

from .routes import router
from .routes_drawings import router as drawings_router
from .routes_live import router as live_router
from .routes_market import router as market_router
from .routes_replay import router as replay_router


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    live = os.environ.get("MARKET_LIVE", "1") != "0"
    if live:
        hub.start()
        autosync.start()
    yield
    if live:
        hub.stop()
        autosync.stop()


app = FastAPI(title="Trading Panel API", version="0.2.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)
app.include_router(router)
app.include_router(market_router)
app.include_router(live_router)
app.include_router(drawings_router)
app.include_router(replay_router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
