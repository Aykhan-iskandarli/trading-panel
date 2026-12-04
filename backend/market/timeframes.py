"""Timeframes used by the chart and the indicator port."""

TF_SECONDS: dict[str, int] = {
    "M1": 60,
    "M3": 180,
    "M5": 300,
    "M15": 900,
    "M30": 1800,
    "H1": 3600,
    "H2": 7200,
    "H4": 14400,
    "D": 86400,
    "W": 604800,
}

# Granularities OANDA serves directly (it has no M3; M3 is always resampled from M1).
OANDA_GRANULARITIES: frozenset[str] = frozenset({"M1", "M5", "M15", "M30", "H1", "H2", "H4", "D", "W"})


def tf_seconds(tf: str) -> int:
    try:
        return TF_SECONDS[tf]
    except KeyError:
        raise ValueError(f"unknown timeframe {tf!r}") from None
