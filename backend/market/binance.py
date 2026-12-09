"""Binance spot REST client, read-only and keyless: crypto candles and last prices.

Docs: https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints
Same interface as OandaClient (`candles`, `recent`), so sync / auto sync / live use either one.
Klines are aligned to UTC (1d at 00:00 UTC, 1w on Monday), as TradingView shows BINANCE:BTCUSDT.
Binance has no bid/ask candles: the trade price stands in for M, B and A alike.
Bar.volume is the number of trades (an integer, like OANDA's tick count).

BINANCE_API_URL overrides the host (default: the market-data-only mirror, reachable where
api.binance.com is geo-blocked).
"""
import json
import os
import time
from collections.abc import Iterator
from types import TracebackType

import requests

from .bars import Bar
from .instruments import get_instrument
from .oanda import Tick
from .timeframes import OANDA_GRANULARITIES

DEFAULT_URL = "https://data-api.binance.vision"
MAX_KLINES_PER_REQUEST = 1000
RETRIES = 4
INTERVALS: dict[str, str] = {
    "S1": "1s",   # Binance's only second interval: 5s..45s are built from it
    "M1": "1m", "M5": "5m", "M15": "15m", "M30": "30m", "H1": "1h", "H2": "2h", "H4": "4h", "D": "1d", "W": "1w",
}
assert set(INTERVALS) == set(OANDA_GRANULARITIES) | {"S1"}


class BinanceError(RuntimeError):
    pass


def symbol_of(instrument: str) -> str:
    return get_instrument(instrument).symbol or instrument.replace("_", "")


def _parse(row: list, now_ms: int) -> tuple[Bar, bool]:
    """A kline row: [open ms, o, h, l, c, volume, close ms, quote volume, trades, ...]."""
    bar = Bar(int(row[0]) // 1000, float(row[1]), float(row[2]), float(row[3]), float(row[4]), int(row[8]))
    return bar, int(row[6]) < now_ms


class BinanceClient:
    def __init__(self, session: requests.Session | None = None, base_url: str | None = None) -> None:
        self._base = (base_url or os.environ.get("BINANCE_API_URL") or DEFAULT_URL).rstrip("/")
        self._session = session or requests.Session()

    def close(self) -> None:
        self._session.close()

    def __enter__(self) -> "BinanceClient":
        return self

    def __exit__(self, exc_type: type[BaseException] | None, exc: BaseException | None,
                 tb: TracebackType | None) -> None:
        self.close()

    def _get(self, path: str, params: dict[str, str | int]) -> object:
        delay = 1.0
        last: Exception | None = None
        for attempt in range(RETRIES):
            try:
                response = self._session.get(self._base + path, params=params, timeout=30)
            except requests.RequestException as exc:
                last = exc
            else:
                if response.status_code < 400:
                    return response.json()
                message = f"Binance {response.status_code}: {response.text[:200]}"
                # 429 / 418: rate limited, wait as told. Other 4xx: our mistake, no retry.
                if response.status_code in (418, 429):
                    delay = max(delay, float(response.headers.get("Retry-After") or delay))
                elif response.status_code < 500:
                    raise BinanceError(message)
                last = BinanceError(message)
            if attempt < RETRIES - 1:
                time.sleep(delay)
                delay *= 2
        raise BinanceError(f"Binance request failed after {RETRIES} attempts: {last}")

    def _klines(self, instrument: str, granularity: str, start: int, limit: int) -> list[list]:
        if granularity not in INTERVALS:
            raise ValueError(f"Binance has no interval for {granularity!r}")
        rows = self._get("/api/v3/klines", {"symbol": symbol_of(instrument), "interval": INTERVALS[granularity],
                                            "startTime": start * 1000, "limit": limit})
        return rows if isinstance(rows, list) else []

    def recent(self, instrument: str, granularity: str, start: int, price: str = "M",
               count: int = MAX_KLINES_PER_REQUEST) -> list[tuple[Bar, bool]]:
        """Candles from `start` on (at most `count`), INCLUDING the one still forming, as (bar, complete)."""
        now_ms = int(time.time() * 1000)
        rows = self._klines(instrument, granularity, start, min(count, MAX_KLINES_PER_REQUEST))
        return [c for c in (_parse(r, now_ms) for r in rows) if c[0].time >= start]

    def candles(self, instrument: str, granularity: str, start: int, end: int,
                price: str = "M") -> Iterator[list[Bar]]:
        """Yield pages of COMPLETE candles whose open time is in [start, end), oldest first."""
        cursor = start
        while cursor < end:
            now_ms = int(time.time() * 1000)
            rows = self._klines(instrument, granularity, cursor, MAX_KLINES_PER_REQUEST)
            page: list[Bar] = []
            stop = len(rows) < MAX_KLINES_PER_REQUEST
            for row in rows:
                bar, complete = _parse(row, now_ms)
                if bar.time < cursor:
                    continue
                if bar.time >= end or not complete:
                    stop = True
                    break
                page.append(bar)
            if page:
                yield page
            if stop or not page:
                return
            cursor = page[-1].time + 1

    def prices(self, instruments: list[str]) -> list[Tick]:
        """Last trade price of each instrument, stamped with the local clock."""
        if not instruments:
            return []
        by_symbol = {symbol_of(i): i for i in instruments}
        rows = self._get("/api/v3/ticker/price", {"symbols": json.dumps(list(by_symbol), separators=(",", ":"))})
        now = time.time()
        return [Tick(by_symbol[r["symbol"]], now, float(r["price"]))
                for r in (rows if isinstance(rows, list) else []) if r.get("symbol") in by_symbol]
