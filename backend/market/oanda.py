"""OANDA v20 REST client, read-only: historical candles.

Docs: https://developer.oanda.com/rest-live-v20/instrument-ep/
Times go both ways as UNIX seconds (Accept-Datetime-Format: UNIX). Candles are aligned the way
TradingView's OANDA charts roll the trading day: 17:00 America/New_York (DST-aware on OANDA's side).
"""
import time
from collections.abc import Iterator
from types import TracebackType

import requests

from .bars import Bar
from .config import oanda_settings
from .timeframes import OANDA_GRANULARITIES

MAX_CANDLES_PER_REQUEST = 5000
RETRIES = 4
_PRICE_KEY = {"M": "mid", "B": "bid", "A": "ask"}


class OandaError(RuntimeError):
    pass


def _error_message(response: requests.Response) -> str:
    try:
        return str(response.json().get("errorMessage", response.text[:200]))
    except ValueError:
        return response.text[:200]


def _parse_candle(raw: dict, price_key: str) -> tuple[Bar, bool]:
    p = raw[price_key]
    bar = Bar(
        time=int(raw["time"].split(".", 1)[0]),
        open=float(p["o"]),
        high=float(p["h"]),
        low=float(p["l"]),
        close=float(p["c"]),
        volume=int(raw.get("volume") or 0),
    )
    return bar, bool(raw.get("complete", False))


class OandaClient:
    def __init__(self, session: requests.Session | None = None) -> None:
        settings = oanda_settings()
        self._base = settings.base_url
        self._session = session or requests.Session()
        self._session.headers.update({
            "Authorization": f"Bearer {settings.token}",
            "Accept-Datetime-Format": "UNIX",
        })

    def close(self) -> None:
        self._session.close()

    def __enter__(self) -> "OandaClient":
        return self

    def __exit__(self, exc_type: type[BaseException] | None, exc: BaseException | None,
                 tb: TracebackType | None) -> None:
        self.close()

    def _get(self, path: str, params: dict[str, str | int]) -> dict:
        delay = 1.0
        last: Exception | None = None
        for attempt in range(RETRIES):
            try:
                response = self._session.get(self._base + path, params=params, timeout=60)
            except requests.RequestException as exc:
                last = exc
            else:
                if response.status_code < 400:
                    return response.json()  # type: ignore[no-any-return]
                message = f"OANDA {response.status_code}: {_error_message(response)}"
                # 4xx other than 429 is our mistake (bad instrument, bad params): no retry.
                if response.status_code != 429 and response.status_code < 500:
                    raise OandaError(message)
                last = OandaError(message)
            if attempt < RETRIES - 1:
                time.sleep(delay)
                delay *= 2
        raise OandaError(f"OANDA request failed after {RETRIES} attempts: {last}")

    def candles(self, instrument: str, granularity: str, start: int, end: int,
                price: str = "M") -> Iterator[list[Bar]]:
        """Yield pages of COMPLETE candles whose open time is in [start, end), oldest first.

        Stops at the first incomplete (still forming) candle, which is never yielded, so the
        caller can store everything it gets.
        """
        if granularity not in OANDA_GRANULARITIES:
            raise ValueError(f"OANDA has no granularity {granularity!r}")
        price_key = _PRICE_KEY[price]
        cursor = start
        while cursor < end:
            body = self._get(f"/v3/instruments/{instrument}/candles", {
                "granularity": granularity,
                "price": price,
                "from": str(cursor),
                "count": MAX_CANDLES_PER_REQUEST,
                "dailyAlignment": 17,
                "alignmentTimezone": "America/New_York",
                "weeklyAlignment": "Friday",
            })
            raw = body.get("candles") or []
            page: list[Bar] = []
            stop = len(raw) < MAX_CANDLES_PER_REQUEST
            for item in raw:
                bar, complete = _parse_candle(item, price_key)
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
