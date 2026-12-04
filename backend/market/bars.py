"""The one bar type shared by the OANDA client, the store and the resampler."""
from dataclasses import dataclass

# Price component of a bar: mid, bid or ask (OANDA's "M" / "B" / "A").
PRICE_COMPONENTS: tuple[str, ...] = ("M", "B", "A")


@dataclass(frozen=True, slots=True)
class Bar:
    time: int  # bar OPEN time, UTC epoch seconds
    open: float
    high: float
    low: float
    close: float
    volume: int  # OANDA tick count, not traded size
