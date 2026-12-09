"""Timeframes used by the chart and the indicator port."""

TF_SECONDS: dict[str, int] = {
    # Second intervals as on TradingView (1s 5s 10s 15s 30s 45s). They live in their own store
    # (market.seconds): fetched when a chart asks for them and kept for SECONDS_KEEP_DAYS.
    "S1": 1,
    "S5": 5,
    "S10": 10,
    "S15": 15,
    "S30": 30,
    "S45": 45,
    "M1": 60,
    "M2": 120,
    "M3": 180,
    "M5": 300,
    "M10": 600,
    "M15": 900,
    "M30": 1800,
    "M45": 2700,
    "H1": 3600,
    "M90": 5400,    # 90 minutes: listed with the minutes on TradingView, longer than an hour
    "H2": 7200,
    "H3": 10800,
    "H4": 14400,
    "H6": 21600,
    "H8": 28800,
    "D": 86400,
    "W": 604800,
    # Calendar months (TradingView's 1M 3M 6M 12M); the seconds are nominal, for ordering and
    # rough windows only: their buckets follow the calendar (resample.bucket_start).
    "MN1": 30 * 86400,
    "MN3": 91 * 86400,
    "MN6": 182 * 86400,
    "MN12": 365 * 86400,
}

MONTHS: dict[str, int] = {"MN1": 1, "MN3": 3, "MN6": 6, "MN12": 12}

# Granularities OANDA serves directly (it has no M3; M3 is always resampled from M1).
OANDA_GRANULARITIES: frozenset[str] = frozenset({"M1", "M5", "M15", "M30", "H1", "H2", "H4", "D", "W"})

SECOND_TFS: tuple[str, ...] = ("S1", "S5", "S10", "S15", "S30", "S45")
# OANDA's own second candles. It has no S1: that one is built from the live price stream.
OANDA_SECOND_GRANULARITIES: frozenset[str] = frozenset({"S5", "S10", "S15", "S30"})


def is_seconds(tf: str) -> bool:
    return tf in SECOND_TFS


def tf_seconds(tf: str) -> int:
    try:
        return TF_SECONDS[tf]
    except KeyError:
        raise ValueError(f"unknown timeframe {tf!r}") from None
