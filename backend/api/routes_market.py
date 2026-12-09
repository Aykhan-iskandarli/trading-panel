"""Data page: OANDA token status, background sync jobs. GET/PUT/POST /api/market/*."""
from typing import Literal

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, Field

from market.config import oanda_status, save_oanda_settings
from market.instruments import INSTRUMENTS
from market.jobs import JobError, jobs
from market.live import autosync, hub
from market.sync import MAX_DAYS
from market.timeframes import OANDA_GRANULARITIES

router = APIRouter(prefix="/api/market")

LOCAL_CLIENTS = {"127.0.0.1", "::1", "localhost", "testclient"}


class OandaStatusOut(BaseModel):
    configured: bool
    environment: str


class SeriesProgressOut(BaseModel):
    instrument: str
    tf: str
    status: Literal["queued", "running", "done", "failed", "cancelled"]
    written: int
    current: int | None
    error: str | None


class SyncJobOut(BaseModel):
    id: str
    days: int
    start: int
    end: int
    created: int
    status: Literal["running", "done", "failed", "cancelled"]
    finished: int | None
    items: list[SeriesProgressOut]


class StreamStatusOut(BaseModel):
    state: Literal["off", "no_token", "connecting", "connected", "error"]
    error: str | None
    last_tick: float | None
    last_heartbeat: float | None


class AutoSyncStatusOut(BaseModel):
    running: bool
    last_run: int | None
    written: int
    error: str | None
    interval: int


class LiveStatusOut(BaseModel):
    stream: StreamStatusOut
    autosync: AutoSyncStatusOut


class MarketStatusOut(BaseModel):
    oanda: OandaStatusOut
    job: SyncJobOut | None
    live: LiveStatusOut


class TokenIn(BaseModel):
    token: str = Field(min_length=8, max_length=500)
    environment: Literal["practice", "live"] = "practice"


class SyncIn(BaseModel):
    instruments: list[str] = Field(min_length=1)
    tfs: list[str] = Field(min_length=1)
    days: int = Field(ge=1, le=MAX_DAYS)


@router.get("/status", response_model=MarketStatusOut)
def market_status() -> MarketStatusOut:
    return MarketStatusOut(
        oanda=OandaStatusOut(**oanda_status()), job=jobs.snapshot(),   # type: ignore[arg-type]
        live=LiveStatusOut(stream=StreamStatusOut(**hub.status()),       # type: ignore[arg-type]
                           autosync=AutoSyncStatusOut(**autosync.status())))   # type: ignore[arg-type]


@router.put("/token", response_model=OandaStatusOut)
def set_token(body: TokenIn, request: Request) -> OandaStatusOut:
    # The token goes into backend/.env on this machine: accept it only from this machine.
    host = request.client.host if request.client else ""
    if host not in LOCAL_CLIENTS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "the OANDA token can only be set from this computer")
    try:
        save_oanda_settings(body.token, body.environment)
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    hub.reconnect()   # the price stream picks up the new token
    return OandaStatusOut(**oanda_status())   # type: ignore[arg-type]


@router.post("/sync", response_model=SyncJobOut, status_code=status.HTTP_202_ACCEPTED)
def start_sync(body: SyncIn) -> SyncJobOut:
    unknown = [i for i in body.instruments if i not in INSTRUMENTS]
    bad_tfs = [t for t in body.tfs if t not in OANDA_GRANULARITIES]
    if unknown or bad_tfs:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"unknown instrument(s): {unknown or '-'}; timeframes OANDA does not serve: {bad_tfs or '-'}")
    paid = [i for i in body.instruments if INSTRUMENTS[i].source == "databento"]
    if paid:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"{paid}: Databento costs credits; download with `py -3 -m market.futures` (shows the cost first)")
    if not oanda_status()["configured"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "OANDA token is not set")
    try:
        job = jobs.start(list(dict.fromkeys(body.instruments)), list(dict.fromkeys(body.tfs)), body.days)
    except JobError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    return SyncJobOut(**job)


@router.post("/sync/cancel")
def cancel_sync() -> dict[str, bool]:
    return {"cancelled": jobs.cancel()}
