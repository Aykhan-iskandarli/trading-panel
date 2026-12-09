"""OANDA v20 REST client, read-only: historical candles, the newest (forming) candles, live prices.

Docs: https://developer.oanda.com/rest-live-v20/instrument-ep/
Times go both ways as UNIX seconds (Accept-Datetime-Format: UNIX). Candles are aligned the way
TradingView's OANDA charts roll the trading day: 17:00 America/New_York (DST-aware on OANDA's side).
"""
import json
import re
import os
import time
from collections.abc import Iterator
from dataclasses import dataclass
from types import TracebackType

import requests

from .bars import Bar
from .config import oanda_settings
from .timeframes import OANDA_GRANULARITIES, OANDA_SECOND_GRANULARITIES

MAX_CANDLES_PER_REQUEST = 5000
RETRIES = 6   # OANDA's gateway sometimes answers 502/504 for a minute or so
_PRICE_KEY = {"M": "mid", "B": "bid", "A": "ask"}


class OandaError(RuntimeError):
    pass


@dataclass(frozen=True, slots=True)
class Tick:
    instrument: str
    time: float   # UTC epoch seconds
    mid: float    # (best bid + best ask) / 2, the same price OANDA's mid candles are built from


def _error_message(response: requests.Response) -> str:
    try:
        return str(response.json().get("errorMessage", response.text[:200]))
    except ValueError:
        pass
    text = response.text or ""
    if "<html" in text[:500].lower():   # a gateway error page: its title is enough
        title = re.search(r"<title>(.*?)</title>", text, re.I | re.S)
        return title.group(1).strip() if title else (response.reason or "HTML error page")
    return text[:200]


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
        self._stream_base = settings.stream_url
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

    def _candle_params(self, granularity: str, price: str) -> dict[str, str | int]:
        if granularity not in OANDA_GRANULARITIES and granularity not in OANDA_SECOND_GRANULARITIES:
            raise ValueError(f"OANDA has no granularity {granularity!r}")
        return {"granularity": granularity, "price": price, "dailyAlignment": 17,
                "alignmentTimezone": "America/New_York", "weeklyAlignment": "Friday"}

    def recent(self, instrument: str, granularity: str, start: int, price: str = "M",
               count: int = MAX_CANDLES_PER_REQUEST) -> list[tuple[Bar, bool]]:
        """Candles from `start` on (at most `count`), INCLUDING the one still forming, as (bar, complete)."""
        params = self._candle_params(granularity, price)
        params.update({"from": str(start), "count": min(count, MAX_CANDLES_PER_REQUEST)})
        body = self._get(f"/v3/instruments/{instrument}/candles", params)
        key = _PRICE_KEY[price]
        return [c for c in (_parse_candle(item, key) for item in body.get("candles") or []) if c[0].time >= start]

    def account_id(self) -> str:
        """OANDA_ACCOUNT_ID when set, otherwise the token's first account (the price stream needs one)."""
        configured = os.environ.get("OANDA_ACCOUNT_ID", "").strip()
        if configured:
            return configured
        accounts = self._get("/v3/accounts", {}).get("accounts") or []
        if not accounts:
            raise OandaError("this token has no OANDA account")
        return str(accounts[0]["id"])

    def prices(self, account: str, instruments: list[str], read_timeout: float = 30) -> Iterator[Tick | None]:
        """OANDA's price stream: a Tick per price change, None per heartbeat (about every 5 s).

        Runs until the connection drops (raises) or the caller stops iterating.
        """
        response = self._session.get(
            f"{self._stream_base}/v3/accounts/{account}/pricing/stream",
            params={"instruments": ",".join(instruments)}, stream=True, timeout=(10, read_timeout))
        try:
            if response.status_code >= 400:
                raise OandaError(f"OANDA stream {response.status_code}: {_error_message(response)}")
            for line in response.iter_lines():
                if not line:
                    continue
                msg = json.loads(line)
                if msg.get("type") == "PRICE":
                    bids, asks = msg.get("bids") or [], msg.get("asks") or []
                    if bids and asks:
                        yield Tick(msg["instrument"], float(msg["time"]),
                                   round((float(bids[0]["price"]) + float(asks[0]["price"])) / 2, 6))
                else:
                    yield None
        finally:
            response.close()

    def candles(self, instrument: str, granularity: str, start: int, end: int,
                price: str = "M") -> Iterator[list[Bar]]:
        """Yield pages of COMPLETE candles whose open time is in [start, end), oldest first.

        Stops at the first incomplete (still forming) candle, which is never yielded, so the
        caller can store everything it gets.
        """
        base_params = self._candle_params(granularity, price)
        price_key = _PRICE_KEY[price]
        cursor = start
        while cursor < end:
            body = self._get(f"/v3/instruments/{instrument}/candles",
                             {**base_params, "from": str(cursor), "count": MAX_CANDLES_PER_REQUEST})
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
