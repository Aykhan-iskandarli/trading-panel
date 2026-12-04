"""Shared pieces of the Pine port: data loading, request.security alignment, Pine labels."""
from bisect import bisect_right
from dataclasses import dataclass

from market.instruments import PARTNERS, Partner
from market.resample import bucket_end
from market.series import NoDataError, ServedBar, get_bars
from market.store import Store

UNLIMITED = 10 ** 9

# Pine `timeframe.period` strings (what "Cari qrafik" puts in labels).
PINE_PERIOD: dict[str, str] = {
    "M1": "1", "M3": "3", "M5": "5", "M15": "15", "M30": "30",
    "H1": "60", "H2": "120", "H4": "240", "D": "D", "W": "W",
}
# Names of the Core overlay's "HTF Timeframe" dropdown (htfLabel in the tooltips).
PINE_HTF_LABEL: dict[str, str] = {
    "M1": "1m", "M3": "3m", "M5": "5m", "M15": "15m", "M30": "30m",
    "H1": "1H", "H2": "2H", "H4": "4H", "D": "1D", "W": "1W",
}


def load_bars(store: Store, instrument: str, tf: str, start: int | None, end: int | None) -> list[ServedBar]:
    """Closed bars only: Pine on historical bars never sees a bar that is still forming."""
    try:
        result = get_bars(store, instrument, tf, start=start, end=end, limit=UNLIMITED)
    except NoDataError:
        return []
    # A bar that opened before `end` but closes after it was still forming then (an H4 candle seen
    # from an M15 chart, or replay stopping mid-candle): not known yet.
    return [b for b in result.bars if b.complete and (end is None or bucket_end(b.time, tf) <= end)]


@dataclass
class Series:
    """A bar series plus the close time of each bar, for request.security-style lookups."""
    tf: str
    bars: list[ServedBar]

    def __post_init__(self) -> None:
        self.ends = [bucket_end(b.time, self.tf) for b in self.bars]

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
