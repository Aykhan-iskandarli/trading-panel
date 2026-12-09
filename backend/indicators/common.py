"""Shared pieces of the Pine port: data loading, request.security alignment, Pine labels."""
from bisect import bisect_right
from dataclasses import dataclass

from market.instruments import PARTNERS, Partner, calendar_of
from market.resample import FX, Calendar, bucket_end, bucket_start
from market.series import NoDataError, ServedBar, get_bars
from market.store import Store
from market.timeframes import tf_seconds

UNLIMITED = 10 ** 9
LIVE_BASE_TF = "M1"   # the bar still forming is built from these

# Pine `timeframe.period` strings (what "Cari qrafik" puts in labels).
PINE_PERIOD: dict[str, str] = {
    "M1": "1", "M3": "3", "M5": "5", "M15": "15", "M30": "30",
    "H1": "60", "H2": "120", "H4": "240", "D": "D", "W": "W",
    "S1": "1S", "S5": "5S", "S10": "10S", "S15": "15S", "S30": "30S", "S45": "45S",
    "M2": "2", "M10": "10", "M45": "45", "M90": "90", "H3": "180", "H6": "360", "H8": "480",
    "MN1": "M", "MN3": "3M", "MN6": "6M", "MN12": "12M",
}
# Names of the Core overlay's "HTF Timeframe" dropdown (htfLabel in the tooltips).
PINE_HTF_LABEL: dict[str, str] = {
    "M1": "1m", "M3": "3m", "M5": "5m", "M15": "15m", "M30": "30m",
    "H1": "1H", "H2": "2H", "H4": "4H", "D": "1D", "W": "1W",
    "M2": "2m", "M10": "10m", "M45": "45m", "M90": "90m", "H3": "3H", "H6": "6H", "H8": "8H",
    "MN1": "1M", "MN3": "3M", "MN6": "6M", "MN12": "12M",
}


def load_bars(store: Store, instrument: str, tf: str, start: int | None, end: int | None) -> list[ServedBar]:
    """Closed bars only: Pine on historical bars never sees a bar that is still forming."""
    try:
        result = get_bars(store, instrument, tf, start=start, end=end, limit=UNLIMITED)
    except NoDataError:
        return []
    # A bar that opened before `end` but closes after it was still forming then (an H4 candle seen
    # from an M15 chart, or replay stopping mid-candle): not known yet.
    cal = calendar_of(instrument)
    return [b for b in result.bars if b.complete and (end is None or bucket_end(b.time, tf, cal) <= end)]


def with_forming(store: Store, instrument: str, tf: str, closed: list[ServedBar], end: int) -> list[ServedBar]:
    """`closed` plus the bar still forming at `end`, built from the stored closed M1 bars after them.

    On its last (realtime) bar Pine sees the forming candle, and objects can appear there (an SMT-F
    box when the live candle trades into a gap, an SD dot). The store only has closed candles of
    each timeframe, but the minute sync keeps M1 a minute behind: folding those minutes gives the
    forming candle as of the last closed minute. Buckets the minutes fully cover count as complete.
    """
    if not closed or tf_seconds(tf) <= tf_seconds(LIVE_BASE_TF):
        return closed
    cal = calendar_of(instrument)
    after = bucket_end(closed[-1].time, tf, cal)
    if after >= end:
        return closed
    out = list(closed)
    base = load_bars(store, instrument, LIVE_BASE_TF, after, end)
    if not base:
        return closed
    known_until = bucket_end(base[-1].time, LIVE_BASE_TF)   # the data reaches this far, not `end`
    for b in base:
        start = bucket_start(b.time, tf, cal)
        last = out[-1]
        if last.time == start and not last.complete:
            out[-1] = ServedBar(start, last.open, max(last.high, b.high), min(last.low, b.low), b.close,
                                last.volume + b.volume, False)
        elif start > last.time:
            out.append(ServedBar(start, b.open, b.high, b.low, b.close, b.volume, False))
    return [x if x.complete or bucket_end(x.time, tf, cal) > known_until
            else ServedBar(x.time, x.open, x.high, x.low, x.close, x.volume, True) for x in out]


@dataclass
class Series:
    """A bar series plus the close time of each bar, for request.security-style lookups."""
    tf: str
    bars: list[ServedBar]
    cal: Calendar = FX    # the instrument's calendar (crypto rolls days at 00:00 UTC)

    def __post_init__(self) -> None:
        self.ends = [bucket_end(b.time, self.tf, self.cal) for b in self.bars]

    def index_at(self, chart_bar_end: int) -> int:
        """request.security(..., lookahead_off) on a historical chart bar: the last bar of this
        series that has CLOSED by the end of the chart bar (-1 if none). With gaps_off a missing
        bar repeats the previous one, which is what "last closed" gives."""
        return bisect_right(self.ends, chart_bar_end) - 1


def pine_partners(instrument: str) -> tuple[Partner, ...]:
    return PARTNERS.get(instrument, ())


def join_names(names: list[str]) -> str:
    """Pine f_join3: names of the partners that diverged, in pair1/pair2/pair3 order, joined by '+'."""
    return "+".join(names)
