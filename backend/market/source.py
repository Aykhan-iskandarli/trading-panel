"""One client for every instrument: OANDA, Binance or Databento by the instrument's source.

Sync, auto sync, Data-page jobs and chart streams take a client factory; this is the default one.
Each underlying client is made on first use, so crypto works without an OANDA token and the other
way round.
"""
from collections.abc import Callable, Iterator
from types import TracebackType

from .bars import Bar
from .binance import BinanceClient
from .databento import DatabentoClient
from .config import oanda_status
from .instruments import source_of
from .oanda import OandaClient, OandaError


class MarketClient:
    def __init__(self, oanda_factory: Callable[[], OandaClient] = OandaClient,
                 binance_factory: Callable[[], BinanceClient] = BinanceClient,
                 databento_factory: Callable[[], DatabentoClient] = DatabentoClient) -> None:
        self._oanda_factory = oanda_factory
        self._binance_factory = binance_factory
        self._databento_factory = databento_factory
        self._oanda: OandaClient | None = None
        self._binance: BinanceClient | None = None
        self._databento: DatabentoClient | None = None

    def _for(self, instrument: str) -> OandaClient | BinanceClient | DatabentoClient:
        if source_of(instrument) == "databento":
            self._databento = self._databento or self._databento_factory()
            return self._databento
        if source_of(instrument) == "binance":
            self._binance = self._binance or self._binance_factory()
            return self._binance
        if not oanda_status()["configured"]:
            raise OandaError("OANDA token is not set")
        self._oanda = self._oanda or self._oanda_factory()
        return self._oanda

    def candles(self, instrument: str, granularity: str, start: int, end: int,
                price: str = "M") -> Iterator[list[Bar]]:
        return self._for(instrument).candles(instrument, granularity, start, end, price)

    def recent(self, instrument: str, granularity: str, start: int, price: str = "M") -> list[tuple[Bar, bool]]:
        return self._for(instrument).recent(instrument, granularity, start, price)

    def close(self) -> None:
        for client in (self._oanda, self._binance, self._databento):
            if client:
                client.close()

    def __enter__(self) -> "MarketClient":
        return self

    def __exit__(self, exc_type: type[BaseException] | None, exc: BaseException | None,
                 tb: TracebackType | None) -> None:
        self.close()
