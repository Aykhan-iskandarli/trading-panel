"""Serve bars of any supported timeframe from the store.

OANDA's own candles are used when that timeframe was synced; otherwise the bars are resampled
from the largest synced lower timeframe whose grid fits (e.g. M3 and M30 from M1, H2 from H1).

A resampled bucket whose end is beyond the source's synced range is returned with
complete=False (a bar still forming). Buckets that start before the synced range would be
partial and are left out.
"""
from dataclasses import dataclass

from .bars import Bar
from .instruments import calendar_of
from .resample import bucket_end, bucket_start, resample
from .store import Store
from .timeframes import TF_SECONDS, is_seconds, tf_seconds

DAY = 86400


@dataclass(frozen=True, slots=True)
class ServedBar:
    time: int
    open: float
    high: float
    low: float
    close: float
    volume: int
    complete: bool


@dataclass(frozen=True)
class Source:
    tf: str                    # timeframe actually read from the store
    native: bool               # True: OANDA's own candles of the requested timeframe
    coverage: tuple[int, int]  # synced [start, end) of that timeframe


@dataclass(frozen=True)
class SeriesResult:
    source: Source
    bars: list[ServedBar]
    has_more: bool  # older bars may exist before bars[0] (the chart can ask again with end=bars[0].time)


class NoDataError(LookupError):
    pass


def _fits(base: str, target: str) -> bool:
    b, t = tf_seconds(base), tf_seconds(target)
    if b >= t:
        return False
    if t <= 3600:
        return t % b == 0
    if t < DAY:
        # Day-anchored intraday (90m, 3h, 6h, 8h): the base must tile both the bucket and the day
        # (H4 can not build H6: its 21:00-01:00 bar crosses 23:00).
        return t % b == 0 and DAY % b == 0
    # Day-anchored targets: any base whose buckets never cross a trading-day boundary.
    return DAY % b == 0 or base == "D"


def pick_source(store: Store, instrument: str, tf: str, price: str = "M") -> Source | None:
    own = store.coverage(instrument, tf, price)
    if own and own[1] > own[0]:
        return Source(tf, True, own)
    for base in sorted(TF_SECONDS, key=tf_seconds, reverse=True):
        if not _fits(base, tf):
            continue
        cov = store.coverage(instrument, base, price)
        if cov and cov[1] > cov[0]:
            return Source(base, False, cov)
    return None


def servable_timeframes(store: Store, instrument: str, price: str = "M") -> list[str]:
    from .seconds import servable   # seconds imports this module
    rest = [tf for tf in TF_SECONDS if not is_seconds(tf) and pick_source(store, instrument, tf, price)]
    # Second bars are fetched on demand: offered for the instruments that are synced at all.
    return (servable(instrument) if rest and price == "M" else []) + rest


def get_bars(store: Store, instrument: str, tf: str, price: str = "M", start: int | None = None,
             end: int | None = None, limit: int = 1000) -> SeriesResult:
    """Bars with open time in [start, end), at most `limit`.

    Without `start`, these are the LAST `limit` bars before `end` (or before now).
    Second timeframes are served from their own store (market.seconds), fetched on demand.
    """
    from .seconds import SecondsStore, get_bars as second_bars   # seconds imports this module
    if is_seconds(tf) and not isinstance(store, SecondsStore):
        return second_bars(instrument, tf, price, start=start, end=end, limit=limit)
    src = pick_source(store, instrument, tf, price)
    if src is None:
        raise NoDataError(f"no synced data for {instrument} {tf} (or any lower timeframe)")
    cov_start, cov_end = src.coverage
    step = tf_seconds(tf)

    if src.native:
        raw = store.read(instrument, tf, price, start=start, end=end, limit=limit)
        bars = [ServedBar(b.time, b.open, b.high, b.low, b.close, b.volume, True) for b in raw]
    else:
        bars = _resampled(store, instrument, tf, price, src, start, end, limit)

    has_more = bool(bars) and bars[0].time - step >= cov_start
    if not bars and start is None and end is not None:
        has_more = end > cov_start
    return SeriesResult(src, bars, has_more)


def _resampled(store: Store, instrument: str, tf: str, price: str, src: Source,
               start: int | None, end: int | None, limit: int) -> list[ServedBar]:
    cov_start, cov_end = src.coverage
    cal = calendar_of(instrument)
    hi = min(end, cov_end) if end is not None else cov_end
    lo = max(start, cov_start) if start is not None else cov_start
    if hi <= lo:
        return []

    def build(read_start: int, read_until: int) -> list[Bar]:
        # Whole buckets only: start at a bucket open, read to the end of the last bucket.
        base = store.read(instrument, src.tf, price, start=bucket_start(read_start, tf, cal),
                          end=bucket_end(bucket_start(read_until - 1, tf, cal), tf, cal))
        return [b for b in resample(base, tf, cal)
                if b.time >= lo and b.time < hi and (end is None or b.time < end)]

    # Grow the window until there are `limit` buckets or the synced range ends, so a request
    # never reads two years of M1 to return a screenful of bars.
    window = max(limit * tf_seconds(tf) * 2, 7 * DAY)
    while True:
        if start is not None:
            until = min(hi, lo + window)
            built = build(lo, until)[:limit]
            done = until >= hi
        else:
            since = max(lo, hi - window)
            built = build(since, hi)[-limit:]
            done = since <= lo
        if len(built) >= limit or done:
            break
        window *= 2

    return [ServedBar(b.time, b.open, b.high, b.low, b.close, b.volume, bucket_end(b.time, tf, cal) <= cov_end)
            for b in built]
