"""Build higher timeframes from lower ones, aligned like OANDA / TradingView OANDA charts.

- Up to H1 the bucket grid is plain UTC (New York's offset is a whole number of hours, so the
  UTC grid and the New York grid are the same).
- H2, H4, D roll with the trading day at 17:00 America/New_York (DST-aware): H4 opens at
  17:00, 21:00, 01:00, 05:00, 09:00, 13:00 New York.
- W starts at Friday 17:00 New York (OANDA's weeklyAlignment=Friday); the first bars of a week
  are Sunday's, since the market is closed in between.

The anchor hour is a parameter: index CFDs may need another one once checked against TradingView.
A bucket's time is its start, even when its first minute has no trade (same as OANDA).
"""
from collections.abc import Iterable
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from .bars import Bar
from .timeframes import tf_seconds

NEW_YORK = ZoneInfo("America/New_York")
DEFAULT_ANCHOR_HOUR = 17
_FRIDAY = 4


def _ny_epoch(day: date, hour: int) -> int:
    return int(datetime.combine(day, time(hour), NEW_YORK).timestamp())


def trading_day_start(t: int, anchor_hour: int = DEFAULT_ANCHOR_HOUR) -> int:
    """Open time (UTC epoch) of the trading day that contains t."""
    local = datetime.fromtimestamp(t, NEW_YORK)
    day = local.date() if local.hour >= anchor_hour else local.date() - timedelta(days=1)
    return _ny_epoch(day, anchor_hour)


def trading_week_start(t: int, anchor_hour: int = DEFAULT_ANCHOR_HOUR) -> int:
    day = datetime.fromtimestamp(trading_day_start(t, anchor_hour), NEW_YORK).date()
    return _ny_epoch(day - timedelta(days=(day.weekday() - _FRIDAY) % 7), anchor_hour)


def bucket_start(t: int, tf: str, anchor_hour: int = DEFAULT_ANCHOR_HOUR) -> int:
    seconds = tf_seconds(tf)
    if tf == "W":
        return trading_week_start(t, anchor_hour)
    if seconds <= 3600:
        return t - t % seconds
    day_start = trading_day_start(t, anchor_hour)
    if tf == "D":
        return day_start
    return day_start + (t - day_start) // seconds * seconds


def next_trading_day_start(t: int, anchor_hour: int = DEFAULT_ANCHOR_HOUR) -> int:
    # +2h past one day lands inside the next trading day whether this one has 23, 24 or 25 hours.
    return trading_day_start(trading_day_start(t, anchor_hour) + 86400 + 7200, anchor_hour)


def bucket_end(b: int, tf: str, anchor_hour: int = DEFAULT_ANCHOR_HOUR) -> int:
    """Exclusive end of the bucket that opens at b."""
    seconds = tf_seconds(tf)
    if seconds <= 3600:
        return b + seconds
    if tf == "W":
        return trading_week_start(b + 7 * 86400 + 7200, anchor_hour)
    day_end = next_trading_day_start(b, anchor_hour)
    return day_end if tf == "D" else min(b + seconds, day_end)


def resample(bars: Iterable[Bar], tf: str, anchor_hour: int = DEFAULT_ANCHOR_HOUR) -> list[Bar]:
    """Aggregate bars (oldest first, all of a lower timeframe than tf) into tf bars."""
    out: list[Bar] = []
    key: int | None = None
    o = h = lo = c = 0.0
    v = 0
    for bar in bars:
        b = bucket_start(bar.time, tf, anchor_hour)
        if b != key:
            if key is not None:
                out.append(Bar(key, o, h, lo, c, v))
            key, o, h, lo, c, v = b, bar.open, bar.high, bar.low, bar.close, bar.volume
        else:
            h = max(h, bar.high)
            lo = min(lo, bar.low)
            c = bar.close
            v += bar.volume
    if key is not None:
        out.append(Bar(key, o, h, lo, c, v))
    return out
