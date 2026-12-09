"""Build higher timeframes from lower ones, aligned like OANDA / TradingView OANDA charts.

- Up to H1 the bucket grid is plain UTC (New York's offset is a whole number of hours, so the
  UTC grid and the New York grid are the same).
- H2, H4, D roll with the trading day at 17:00 America/New_York (DST-aware): H4 opens at
  17:00, 21:00, 01:00, 05:00, 09:00, 13:00 New York.
- W starts at Friday 17:00 New York (OANDA's weeklyAlignment=Friday); the first bars of a week
  are Sunday's, since the market is closed in between.

The calendar is a parameter: crypto (Binance) rolls at 00:00 UTC with Monday weeks.
A bucket's time is its start, even when its first minute has no trade (same as OANDA).
"""
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from .bars import Bar
from .timeframes import MONTHS, tf_seconds

NEW_YORK = ZoneInfo("America/New_York")
UTC_ZONE = ZoneInfo("UTC")
DEFAULT_ANCHOR_HOUR = 17
_MONDAY = 0
_FRIDAY = 4
_SUNDAY = 6


@dataclass(frozen=True)
class Calendar:
    """Where trading days and weeks start (H2/H4/D/W buckets).

    fx: OANDA forex, metals and index CFDs: 17:00 New York, weeks from Friday 17:00.
    crypto: Binance (and TradingView's Binance charts): 00:00 UTC, weeks from Monday 00:00 UTC.
    cme: CME Globex futures (TradingView's MGC1!): 18:00 New York, weeks from Sunday 18:00.
    """
    tz: ZoneInfo
    anchor_hour: int
    week_day: int


FX = Calendar(NEW_YORK, DEFAULT_ANCHOR_HOUR, _FRIDAY)
CRYPTO = Calendar(UTC_ZONE, 0, _MONDAY)
CME = Calendar(NEW_YORK, 18, _SUNDAY)

CalendarLike = Calendar | int


def _cal(cal: CalendarLike) -> Calendar:
    # A bare hour is the old "anchor hour" parameter: New York, Friday weeks.
    return cal if isinstance(cal, Calendar) else Calendar(NEW_YORK, cal, _FRIDAY)


def _day_epoch(cal: Calendar, day: date) -> int:
    return int(datetime.combine(day, time(cal.anchor_hour), cal.tz).timestamp())


def trading_day_start(t: int, cal: CalendarLike = FX) -> int:
    """Open time (UTC epoch) of the trading day that contains t."""
    c = _cal(cal)
    local = datetime.fromtimestamp(t, c.tz)
    day = local.date() if local.hour >= c.anchor_hour else local.date() - timedelta(days=1)
    return _day_epoch(c, day)


def trading_week_start(t: int, cal: CalendarLike = FX) -> int:
    c = _cal(cal)
    day = datetime.fromtimestamp(trading_day_start(t, c), c.tz).date()
    return _day_epoch(c, day - timedelta(days=(day.weekday() - c.week_day) % 7))


def _trading_date(t: int, cal: Calendar) -> date:
    """The date a trading day is named by: FX's day opening Sunday 17:00 is Monday's."""
    local = datetime.fromtimestamp(trading_day_start(t, cal), cal.tz)
    return local.date() + timedelta(days=1) if cal.anchor_hour >= 12 else local.date()


def _period_open(first: date, cal: Calendar) -> int:
    """Open of the trading day named `first` (the evening before for FX)."""
    return _day_epoch(cal, first - timedelta(days=1) if cal.anchor_hour >= 12 else first)


def _month_first(t: int, tf: str, cal: Calendar) -> date:
    n = MONTHS[tf]
    d = _trading_date(t, cal)
    return date(d.year, (d.month - 1) // n * n + 1, 1)


def bucket_start(t: int, tf: str, cal: CalendarLike = FX) -> int:
    seconds = tf_seconds(tf)
    if tf in MONTHS:
        # Calendar months: the period opens with its first trading day (1M 3M 6M 12M, TradingView)
        c = _cal(cal)
        return _period_open(_month_first(t, tf, c), c)
    if tf == "W":
        return trading_week_start(t, cal)
    if seconds <= 3600:
        return t - t % seconds
    day_start = trading_day_start(t, cal)
    if tf == "D":
        return day_start
    return day_start + (t - day_start) // seconds * seconds


def next_trading_day_start(t: int, cal: CalendarLike = FX) -> int:
    # +2h past one day lands inside the next trading day whether this one has 23, 24 or 25 hours.
    return trading_day_start(trading_day_start(t, cal) + 86400 + 7200, cal)


def bucket_end(b: int, tf: str, cal: CalendarLike = FX) -> int:
    """Exclusive end of the bucket that opens at b."""
    seconds = tf_seconds(tf)
    if seconds <= 3600:
        return b + seconds
    if tf in MONTHS:
        c = _cal(cal)
        first = _month_first(b + 7200, tf, c)   # b is the evening before the 1st for FX
        month = first.month - 1 + MONTHS[tf]
        return _period_open(date(first.year + month // 12, month % 12 + 1, 1), c)
    if tf == "W":
        return trading_week_start(b + 7 * 86400 + 7200, cal)
    day_end = next_trading_day_start(b, cal)
    return day_end if tf == "D" else min(b + seconds, day_end)


def resample(bars: Iterable[Bar], tf: str, cal: CalendarLike = FX) -> list[Bar]:
    """Aggregate bars (oldest first, all of a lower timeframe than tf) into tf bars."""
    out: list[Bar] = []
    key: int | None = None
    o = h = lo = c = 0.0
    v = 0
    for bar in bars:
        b = bucket_start(bar.time, tf, cal)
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
