"""ZEN version (from Jarvis) in use, and its input defaults.

GET  /api/indicator/source          the state (polled by the chart every minute)
POST /api/indicator/source/refresh  ask Jarvis right now (the chart's "Yenilə" button)

The Pine code itself is not served: it stays on the server.
"""
from fastapi import APIRouter, Depends
from fastapi.concurrency import run_in_threadpool

from indicators.pine_source import pine_sync

from .access import require_vip

# The ZEN indicator is a Mentorship (VIP) perk.
router = APIRouter(prefix="/api/indicator", dependencies=[Depends(require_vip)])


@router.get("/source")
def indicator_source() -> dict:
    return pine_sync.state.public()


@router.post("/source/refresh")
async def refresh_indicator_source() -> dict:
    await run_in_threadpool(pine_sync.check)
    return pine_sync.state.public()
