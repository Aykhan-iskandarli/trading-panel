"""FastAPI app.  Run from backend/:  py -3 -m uvicorn api.main:app --reload --port 8001

On startup the live feed begins (OANDA price stream + minute auto sync); MARKET_LIVE=0 turns it off.
"""
import os
from pathlib import Path
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from market.config import cors_origins
from indicators.pine_source import pine_sync
from market.live import autosync, hub
from market.seconds import SecondRecorder
from market.paper_live import PaperEngine

from .auth import AuthMiddleware
from .routes import router
from .routes_auth import router as auth_router
from .routes_admin import router as admin_router
from .routes_access import router as access_router
from .routes_drawings import router as drawings_router
from .routes_live import router as live_router
from .routes_market import router as market_router
from .routes_pine import router as pine_router
from .routes_paper import router as paper_router
from .routes_replay import router as replay_router


paper_engine = PaperEngine(hub.last)
second_recorder = SecondRecorder(hub)   # OANDA's 1s bars, built from the price stream


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    live = os.environ.get("MARKET_LIVE", "1") != "0"
    if live:
        hub.start()
        autosync.start()
        second_recorder.start()
        paper_engine.start()   # demo account: fills limit / stop / TP / SL on live prices
        pine_sync.start()   # the ZEN indicator published in Jarvis
    yield
    if live:
        hub.stop()
        autosync.stop()
        second_recorder.stop()
        paper_engine.stop()
        pine_sync.stop()


app = FastAPI(title="Trading Panel API", version="0.2.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["*"],
    allow_credentials=True,
)
# Logged-in users only (email / Google); open in local development when login is off.
app.add_middleware(AuthMiddleware)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(access_router)
app.include_router(router)
app.include_router(market_router)
app.include_router(live_router)
app.include_router(drawings_router)
app.include_router(replay_router)
app.include_router(pine_router)
app.include_router(paper_router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# Production (one container): the built frontend is served from here too. Unknown paths outside
# /api get index.html, so the React routes (/chart, /data) open on reload. In development vite
# serves the frontend and this directory does not exist.
FRONTEND_DIST = Path(os.environ.get("FRONTEND_DIST", Path(__file__).resolve().parents[2] / "frontend" / "dist"))


class SpaFiles(StaticFiles):
    async def get_response(self, path: str, scope):  # noqa: ANN001, ANN201
        path = path.replace("\\", "/")             # Windows: StaticFiles gives "api\x"
        try:
            response = await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code != 404 or path.startswith("api/"):
                raise
            response = await super().get_response("index.html", scope)
        if response.status_code == 404 and not path.startswith("api/"):
            response = await super().get_response("index.html", scope)
        if not path.startswith("assets/"):
            response.headers["Cache-Control"] = "no-cache"   # hashed assets cache; the page picks up a new deploy
        return response


if (FRONTEND_DIST / "index.html").is_file():
    app.mount("/", SpaFiles(directory=FRONTEND_DIST, html=True), name="frontend")
