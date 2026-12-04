"""GET /api/replay/frames: the chart's forming candle step by step after a chosen moment (bar replay)."""
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel

from market.replay import Frame, replay_page, step_fits

from .deps import StoreDep, bad_request, check_instrument, check_tf

router = APIRouter(prefix="/api/replay")


class FrameOut(BaseModel):
    t: int            # replay clock after the step
    time: int         # chart candle open
    open: float
    high: float
    low: float
    close: float
    volume: int
    complete: bool


class FramesOut(BaseModel):
    instrument: str
    tf: str
    step: str
    start: int
    bucket: int               # stored bars from here on are the future
    base: FrameOut | None     # the candle already forming at `start`
    frames: list[FrameOut]
    next: int | None          # ask again with start=next for more


def _out(f: Frame) -> FrameOut:
    return FrameOut(t=f.t, time=f.time, open=f.open, high=f.high, low=f.low, close=f.close, volume=f.volume,
                    complete=f.complete)


@router.get("/frames", response_model=FramesOut)
def frames(
    store: StoreDep,
    instrument: str,
    tf: str,
    step: str,
    start: Annotated[int, Query(ge=0, description="replay clock, UTC epoch seconds")],
    price: Literal["M", "B", "A"] = "M",
) -> FramesOut:
    check_instrument(instrument)
    check_tf(tf)
    check_tf(step)
    if not step_fits(step, tf):
        raise bad_request(f"step {step} is longer than the chart timeframe {tf}")
    page = replay_page(store, instrument, tf, step, start, price)
    return FramesOut(instrument=instrument, tf=tf, step=step, start=start, bucket=page.bucket,
                     base=_out(page.base) if page.base else None, frames=[_out(f) for f in page.frames],
                     next=page.next)
