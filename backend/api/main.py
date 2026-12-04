"""FastAPI app.  Run from backend/:  py -3 -m uvicorn api.main:app --reload --port 8001"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from market.config import cors_origins

from .routes import router

app = FastAPI(title="Trading Panel API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_methods=["GET"],
    allow_headers=["*"],
)
app.include_router(router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
