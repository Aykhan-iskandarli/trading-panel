"""GET /api/live/stream: one chart's live bars as Server-Sent Events.

Messages (`data:` lines, JSON):
  {"type": "bars",   "bars": [...]}   OANDA's newest candles: fills the gap after the stored history,
                                       and later replaces a tick-built bar with the official one
  {"type": "bar",    "bar": {...}}    a bar changed (the forming one, or one that just closed)
  {"type": "status", "state": ..., "last_tick": ...}   the price stream's state, every few seconds
"""
import asyncio
import dataclasses
import json
import threading
import time
from concurrent.futures import Future
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import APIRouter, Query, Request
from fastapi.responses import StreamingResponse

from market.config import oanda_status
from market.live import LiveBar, LiveSeries, fetch_recent, hub
from market.instruments import source_of
from market.seconds import recent_bars
from market.source import MarketClient
from market.timeframes import tf_seconds

from .deps import check_instrument, check_tf

router = APIRouter(prefix="/api/live")

POLL = 0.25          # seconds between tick reads
STATUS_EVERY = 5.0   # seconds between status messages (they double as keep-alives)
RETRY_FETCH = 10.0   # seconds before asking OANDA again after a failed candle request
SHARE_SECONDS = 5.0  # a candle answer serves every chart asking the same thing this long


def _event(payload: dict[str, object]) -> str:
    return f"data: {json.dumps(payload, separators=(',', ':'))}\n\n"


def _bars(bars: list[LiveBar]) -> str:
    return _event({"type": "bars", "bars": [b.out() for b in bars]})


def live_ok(instrument: str) -> bool:
    """Whether candles can be asked for now: Binance needs no token, Databento has no live feed."""
    source = source_of(instrument)
    return source == "binance" or (source == "oanda" and bool(oanda_status()["configured"]))


def _fetch(instrument: str, tf: str, since: int) -> list[LiveBar]:
    if tf == "S1" and source_of(instrument) == "oanda":
        # OANDA has no 1s candles: the recorded ones; ticks build the rest
        return [LiveBar(b.time, b.open, b.high, b.low, b.close, b.volume, True)
                for b in recent_bars(instrument, tf, since)]
    with MarketClient() as client:
        return fetch_recent(client, instrument, tf, since)


# One OANDA request per (instrument, interval, start), whatever the number of charts: at a bar close every
# open chart of that symbol asks for the same official candle in the same second. The first caller fetches,
# the ones arriving meanwhile wait for its answer, later ones within SHARE_SECONDS reuse it.
_share_lock = threading.Lock()
_inflight: dict[tuple[str, str, int], Future] = {}
_answers: dict[tuple[str, str, int], tuple[float, list[LiveBar]]] = {}


def _copies(bars: list[LiveBar]) -> list[LiveBar]:
    return [dataclasses.replace(b) for b in bars]   # each chart's LiveSeries edits its own bars


def _shared_fetch(instrument: str, tf: str, since: int) -> list[LiveBar]:
    key = (instrument, tf, since)
    with _share_lock:
        now = time.monotonic()
        for k in [k for k, (at, _) in _answers.items() if now - at >= SHARE_SECONDS]:
            del _answers[k]
        if key in _answers:
            return _copies(_answers[key][1])
        waiting = _inflight.get(key)
        if waiting is None:
            _inflight[key] = mine = Future()
    if waiting is not None:
        return _copies(waiting.result(timeout=60))
    try:
        bars = _fetch(instrument, tf, since)
    except Exception as exc:
        with _share_lock:
            _inflight.pop(key, None)
        mine.set_exception(exc)
        raise
    with _share_lock:
        _answers[key] = (time.monotonic(), bars)
        _inflight.pop(key, None)
    mine.set_result(bars)
    return _copies(bars)


async def live_events(request: Request, instrument: str, tf: str, since: int | None) -> AsyncIterator[str]:
    series = LiveSeries(instrument, tf)
    seq = hub.seq()                       # taken before the fetch: no tick between the two is lost
    step = tf_seconds(tf)
    # Without a start: from a whole bar, so charts opened in the same bar share one request.
    want = since if since is not None else (int(time.time()) - 300 * step) // step * step
    fetched = False
    next_fetch = 0.0
    next_status = 0.0
    yield _event({"type": "hello", "instrument": instrument, "tf": tf})
    while not await request.is_disconnected():
        now = time.time()
        if not fetched and now >= next_fetch and live_ok(instrument):
            try:
                yield _bars(series.merge(await asyncio.to_thread(_shared_fetch, instrument, tf, want)))
                fetched = True
            except Exception as exc:   # OANDA down or no token yet: keep streaming ticks, retry later
                next_fetch = now + RETRY_FETCH
                yield _event({"type": "error", "message": str(exc)[:200]})
        if series.official_due and now >= series.official_due[0]:
            closed_bucket = series.official_due[1]
            series.official_due = None
            try:
                yield _bars(series.merge(await asyncio.to_thread(_shared_fetch, instrument, tf, closed_bucket)))
            except Exception:
                pass   # the tick-built bar stays; the auto sync stores OANDA's candle anyway

        ticks, seq = hub.after(instrument, seq)
        if ticks:
            for bar in series.apply(ticks, now):
                yield _event({"type": "bar", "bar": bar.out()})
        if now >= next_status:
            next_status = now + STATUS_EVERY
            feed = hub.feed(instrument)
            yield _event({"type": "status", "state": feed["state"], "last_tick": feed["last_tick"]})
        await asyncio.sleep(POLL)


@router.get("/stream")
async def live_stream(
    request: Request,
    instrument: str,
    tf: str,
    since: Annotated[int | None, Query(ge=0, description="open time of the chart's newest bar")] = None,
) -> StreamingResponse:
    check_instrument(instrument)
    check_tf(tf)
    return StreamingResponse(live_events(request, instrument, tf, since), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
