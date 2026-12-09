"""Databento Historical HTTP client, read-only: CME futures OHLCV bars (no live data).

Docs: https://databento.com/docs/api-reference-historical
- Auth: HTTP Basic, the API key as user name, empty password (DATABENTO_API_KEY in backend/.env).
- GLBX.MDP3 = CME Globex (CME, CBOT, NYMEX, COMEX). Continuous symbols "MGC.c.0" follow the front
  month and roll at expiry, like TradingView's MGC1!. Prices are the contract's own (not adjusted).
- ohlcv-1m / ohlcv-1h: `ts_event` is the bar's open (ns); minutes without trades have no row.
  ohlcv-1d is cut at UTC midnight, not at the CME session, so D/H4/W are resampled from these.
- Every request costs credits by data size: `cost()` asks first, the download CLI shows it.
"""
import csv
import io
import os
from collections.abc import Iterator
from datetime import UTC, datetime
from types import TracebackType

import requests

from .bars import Bar
from .instruments import get_instrument

DEFAULT_URL = "https://hist.databento.com/v0"
DATASET = "GLBX.MDP3"
SCHEMAS: dict[str, str] = {"M1": "ohlcv-1m", "H1": "ohlcv-1h"}
WINDOW: dict[str, int] = {"M1": 30 * 86400, "H1": 366 * 86400}   # one request per window
PRICE_SCALE = 1e-9


class DatabentoError(RuntimeError):
    pass


def symbol_of(instrument: str) -> str:
    found = get_instrument(instrument)
    if not found.symbol:
        raise DatabentoError(f"{instrument} has no Databento symbol")
    return found.symbol


def _iso(t: int) -> str:
    return datetime.fromtimestamp(t, UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _epoch(value: str) -> int:
    """ts_event as UNIX nanoseconds, or ISO 8601 (with nanoseconds) when pretty_ts is on."""
    if value.isdigit():
        return int(value) // 1_000_000_000
    head = value.rstrip("Z")[:19]
    return int(datetime.fromisoformat(head).replace(tzinfo=UTC).timestamp())


def _price(value: str) -> float:
    # Fixed-point integers (1 unit = 1e-9) unless pretty_px gave a decimal.
    return round(float(value) if "." in value else int(value) * PRICE_SCALE, 6)


def parse_csv(text: str) -> list[Bar]:
    bars: dict[int, Bar] = {}
    for row in csv.DictReader(io.StringIO(text)):
        t = _epoch(row["ts_event"])
        bars[t] = Bar(t, _price(row["open"]), _price(row["high"]), _price(row["low"]), _price(row["close"]),
                      int(row["volume"]))
    return [bars[t] for t in sorted(bars)]


class DatabentoClient:
    def __init__(self, session: requests.Session | None = None, key: str | None = None,
                 base_url: str | None = None) -> None:
        self._key = key if key is not None else os.environ.get("DATABENTO_API_KEY", "").strip()
        self._base = (base_url or os.environ.get("DATABENTO_API_URL") or DEFAULT_URL).rstrip("/")
        self._session = session or requests.Session()
        self._available_end: int | None = None

    @property
    def configured(self) -> bool:
        return bool(self._key)

    def close(self) -> None:
        self._session.close()

    def __enter__(self) -> "DatabentoClient":
        return self

    def __exit__(self, exc_type: type[BaseException] | None, exc: BaseException | None,
                 tb: TracebackType | None) -> None:
        self.close()

    def _post(self, method: str, data: dict[str, str]) -> requests.Response:
        if not self._key:
            raise DatabentoError("DATABENTO_API_KEY is not set (backend/.env)")
        response = self._session.post(f"{self._base}/{method}", data=data, auth=(self._key, ""), timeout=300)
        if response.status_code >= 400:
            try:
                detail = response.json().get("detail")
                message = detail.get("message") if isinstance(detail, dict) else detail
            except ValueError:
                message = response.text[:200]
            raise DatabentoError(f"Databento {response.status_code}: {message}")
        return response

    def _range(self, instrument: str, granularity: str, start: int, end: int) -> dict[str, str]:
        if granularity not in SCHEMAS:
            raise ValueError(f"Databento bars are synced as {sorted(SCHEMAS)}, not {granularity!r}")
        return {"dataset": DATASET, "symbols": symbol_of(instrument), "stype_in": "continuous",
                "schema": SCHEMAS[granularity], "start": _iso(start), "end": _iso(end)}

    def available_end(self) -> int:
        """Up to when the dataset can be asked for (a request past it is an error)."""
        if self._available_end is None:
            body = self._post("metadata.get_dataset_range", {"dataset": DATASET}).json()
            schema = (body.get("schema") or {}).get(SCHEMAS["M1"]) or {}
            self._available_end = _epoch(str(schema.get("end") or body["end"]))
        return self._available_end

    def cost(self, instrument: str, granularity: str, start: int, end: int) -> float:
        """US dollars the bars of [start, end) would cost."""
        end = min(end, self.available_end())
        if end <= start:
            return 0.0
        return float(self._post("metadata.get_cost", self._range(instrument, granularity, start, end)).json())

    def candles(self, instrument: str, granularity: str, start: int, end: int,
                price: str = "M") -> Iterator[list[Bar]]:
        """Yield pages of bars whose open time is in [start, end), oldest first (all complete)."""
        end = min(end, self.available_end())
        cursor = start
        while cursor < end:
            stop = min(cursor + WINDOW[granularity], end)
            data = {**self._range(instrument, granularity, cursor, stop), "encoding": "csv"}
            page = [b for b in parse_csv(self._post("timeseries.get_range", data).text) if cursor <= b.time < stop]
            if page:
                yield page
            cursor = stop

    def recent(self, instrument: str, granularity: str, start: int, price: str = "M") -> list[tuple[Bar, bool]]:
        return []   # no live feed: the chart shows the downloaded history only
