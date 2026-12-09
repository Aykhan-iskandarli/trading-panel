"""Last price and the day's change of every instrument, for the symbol list.

Change is against the close of the previous trading day, as TradingView's watchlist shows it:
the trading day of the last price (forex rolls at 17:00 New York, crypto at 00:00 UTC). Over a
forex weekend the last price is Friday's, so the change is Friday's.
"""
from collections.abc import Callable
from dataclasses import dataclass

from .instruments import INSTRUMENTS, calendar_of
from .oanda import Tick
from .resample import trading_day_start
from .store import Store

BASE_TF = "M1"


@dataclass(frozen=True)
class Quote:
    instrument: str
    price: float | None
    prev_close: float | None
    time: int | None          # when `price` was traded (UTC epoch seconds)

    @property
    def change_pct(self) -> float | None:
        if self.price is None or not self.prev_close:
            return None
        return (self.price - self.prev_close) / self.prev_close * 100


def quote(store: Store, instrument: str, last_tick: Tick | None) -> Quote:
    stored = store.read(instrument, BASE_TF, "M", limit=1)
    price: float | None = None
    at: int | None = None
    if stored:
        price, at = stored[-1].close, stored[-1].time + 60
    if last_tick and (at is None or last_tick.time >= at):
        price, at = last_tick.mid, int(last_tick.time)
    if price is None or at is None:
        return Quote(instrument, None, None, None)
    day_open = trading_day_start(at - 1, calendar_of(instrument))
    before = store.read(instrument, BASE_TF, "M", end=day_open, limit=1)
    return Quote(instrument, price, before[-1].close if before else None, at)


def all_quotes(store: Store, last_tick: Callable[[str], Tick | None]) -> list[Quote]:
    return [quote(store, i, last_tick(i)) for i in INSTRUMENTS]
