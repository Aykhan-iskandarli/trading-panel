"""Bar replay: how the chart looked minute by minute after a chosen moment.

Everything is built from M1, so a higher-timeframe candle grows the way it really did (its high
and low appear when they happened). A "frame" is the state of the chart's forming candle after
one replay step; `t` is the replay clock after that step (nothing at or after `t` is known yet).

    base    the chart candle that is already forming at `start` (minutes before `start`), or None
    bucket  open time of the chart candle that contains `start`: stored bars from there on are
            the future and must not be shown
    frames  one per step, oldest first
    next    where the next page starts (None: no more data)
"""
from dataclasses import dataclass

from .bars import Bar
from .instruments import calendar_of
from .resample import FX, Calendar, bucket_end, bucket_start
from .series import NoDataError, get_bars
from .store import Store
from .timeframes import is_seconds, tf_seconds

SOURCE_TF = "M1"
MINUTE = 60
PAGE_MINUTES = 20_000   # about two trading weeks of M1 per page


@dataclass(frozen=True, slots=True)
class Frame:
    t: int          # replay clock after this step
    time: int       # open time of the chart candle
    open: float
    high: float
    low: float
    close: float
    volume: int
    complete: bool  # the step ended the candle


@dataclass(frozen=True)
class ReplayPage:
    bucket: int
    base: Frame | None
    frames: list[Frame]
    next: int | None


def step_fits(step: str, tf: str) -> bool:
    """A step must not be longer than the chart candle (a step of a whole candle is fine)."""
    return tf_seconds(step) <= tf_seconds(tf)


def source_of_tf(instrument: str, tf: str) -> str:
    """What a replay is built from: M1, or for a second chart its own base (OANDA S5 / S1, Binance S1)."""
    if is_seconds(tf):
        from .seconds import base_of   # seconds imports series, which this module imports too
        return base_of(instrument, tf) or SOURCE_TF
    return SOURCE_TF


def _minutes(store: Store, instrument: str, price: str, start: int, end: int | None, limit: int,
             source: str = SOURCE_TF) -> list[Bar]:
    try:
        result = get_bars(store, instrument, source, price, start=start, end=end, limit=limit)
    except NoDataError:
        return []
    return [Bar(b.time, b.open, b.high, b.low, b.close, b.volume) for b in result.bars if b.complete]


class _Candle:
    """The chart candle being built from minutes."""

    def __init__(self, tf: str, cal: Calendar = FX) -> None:
        self.tf = tf
        self.cal = cal
        self.time: int | None = None
        self.o = self.h = self.lo = self.c = 0.0
        self.v = 0

    def add(self, bar: Bar) -> None:
        b = bucket_start(bar.time, self.tf, self.cal)
        if b != self.time:
            self.time, self.o, self.h, self.lo, self.c, self.v = b, bar.open, bar.high, bar.low, bar.close, bar.volume
        else:
            self.h = max(self.h, bar.high)
            self.lo = min(self.lo, bar.low)
            self.c = bar.close
            self.v += bar.volume

    def frame(self, t: int) -> Frame:
        assert self.time is not None
        return Frame(t, self.time, self.o, self.h, self.lo, self.c, self.v, t >= bucket_end(self.time, self.tf, self.cal))


def replay_page(store: Store, instrument: str, tf: str, step: str, start: int,
                price: str = "M", page_minutes: int = PAGE_MINUTES) -> ReplayPage:
    cal = calendar_of(instrument)
    source = source_of_tf(instrument, tf)
    unit = tf_seconds(source)   # one source bar: a minute, or 5 s / 1 s on a second chart
    if source != SOURCE_TF:
        from .seconds import MAX_PAGE
        page_minutes = min(page_minutes, MAX_PAGE - 1)   # a second-bar request returns at most MAX_PAGE
    bucket = bucket_start(start, tf, cal)
    candle = _Candle(tf, cal)
    for bar in _minutes(store, instrument, price, bucket, start, limit=10 ** 6, source=source):
        candle.add(bar)
    base = candle.frame(start) if candle.time is not None else None

    # One extra bar tells whether the last one closes its step.
    minutes = _minutes(store, instrument, price, start, None, limit=page_minutes + 1, source=source)
    more = len(minutes) > page_minutes
    frames: list[Frame] = []
    for i, bar in enumerate(minutes[:page_minutes]):
        candle.add(bar)
        nxt = minutes[i + 1] if i + 1 < len(minutes) else None
        if nxt is None or bucket_start(nxt.time, step, cal) != bucket_start(bar.time, step, cal):
            frames.append(candle.frame(bar.time + unit))
    if not more:
        return ReplayPage(bucket, base, frames, None)
    if not frames:   # one step longer than a page: end the page with a partial step
        frames.append(candle.frame(minutes[page_minutes - 1].time + unit))
    # A page that stops inside a step: the next page starts again after the last frame.
    last_t = frames[-1].t
    return ReplayPage(bucket, base, frames, next(m.time for m in minutes if m.time >= last_t))
