"""Crypto: the UTC calendar, the Binance client, routing by source, quotes.

No network: Binance is a fake session. Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import tempfile
import unittest
from datetime import UTC, datetime
from pathlib import Path
from unittest import mock

from market.bars import Bar
from market.binance import BinanceClient
from market.instruments import PARTNERS, calendar_of
from market.live import LiveSeries
from market.oanda import Tick
from market.quotes import quote
from market.resample import CRYPTO, FX, bucket_end, bucket_start, resample
from market.source import MarketClient
from market.store import Store
from market.sync import find_gaps


def utc(y: int, mo: int, d: int, h: int, mi: int = 0) -> int:
    return int(datetime(y, mo, d, h, mi, tzinfo=UTC).timestamp())


class CryptoCalendarTests(unittest.TestCase):
    def test_days_and_h4_roll_at_utc_midnight(self) -> None:
        t = utc(2026, 7, 15, 13, 30)   # Wednesday
        self.assertEqual(bucket_start(t, "H4", CRYPTO), utc(2026, 7, 15, 12))
        self.assertEqual(bucket_start(t, "D", CRYPTO), utc(2026, 7, 15, 0))
        self.assertEqual(bucket_end(utc(2026, 7, 15, 0), "D", CRYPTO), utc(2026, 7, 16, 0))
        # the forex calendar puts the same minute in the 17:00 New York day
        self.assertEqual(bucket_start(t, "D", FX), utc(2026, 7, 14, 21))

    def test_weeks_start_on_monday(self) -> None:
        sunday = utc(2026, 7, 19, 23)
        self.assertEqual(bucket_start(sunday, "W", CRYPTO), utc(2026, 7, 13, 0))
        self.assertEqual(bucket_end(utc(2026, 7, 13, 0), "W", CRYPTO), utc(2026, 7, 20, 0))

    def test_no_dst_shift(self) -> None:
        # New York changes its clock on 2026-03-08; the crypto grid does not move.
        self.assertEqual(bucket_start(utc(2026, 3, 9, 1), "H4", CRYPTO), utc(2026, 3, 9, 0))

    def test_resample_weekend_hours(self) -> None:
        bars = [Bar(utc(2026, 7, 18, h), 1, 2, 0.5, 1.5, 1) for h in range(24)]   # a Saturday
        days = resample(bars, "D", CRYPTO)
        self.assertEqual([b.time for b in days], [utc(2026, 7, 18, 0)])

    def test_instrument_calendars(self) -> None:
        self.assertIs(calendar_of("BTC_USD"), CRYPTO)
        self.assertIs(calendar_of("XAU_USD"), FX)
        self.assertEqual([p.instrument for p in PARTNERS["BTC_USD"]], ["ETH_USD"])

    def test_live_series_uses_the_crypto_calendar(self) -> None:
        s = LiveSeries("BTC_USD", "D")
        s.apply([Tick("BTC_USD", utc(2026, 7, 18, 22, 30), 100.0)])   # Saturday night UTC
        assert s.forming is not None
        self.assertEqual(s.forming.time, utc(2026, 7, 18, 0))

    def test_gaps_on_a_weekend_count_for_crypto(self) -> None:
        times = [utc(2026, 7, 17, 20, 0), utc(2026, 7, 19, 22, 0)]   # Friday -> Sunday hole
        self.assertEqual(find_gaps(times, "M1"), [])
        self.assertEqual(len(find_gaps(times, "M1", always_open=True)), 1)


class HubFeedTests(unittest.TestCase):
    def test_crypto_ticks_do_not_make_oanda_charts_live(self) -> None:
        from market.live import PriceHub
        hub = PriceHub(instruments=("XAU_USD", "BTC_USD"))
        hub.push(Tick("BTC_USD", 1_000.0, 43_000.0))
        self.assertIsNone(hub.feed("XAU_USD")["last_tick"])
        self.assertEqual(hub.feed("BTC_USD")["last_tick"], 1_000.0)
        self.assertIsNone(hub.status()["last_tick"])     # the Data page card is OANDA's stream
        hub.push(Tick("XAU_USD", 900.0, 3_800.0))
        self.assertEqual(hub.feed("XAU_USD")["last_tick"], 900.0)


class FakeResponse:
    def __init__(self, body: object, status: int = 200) -> None:
        self.status_code = status
        self._body = body
        self.text = str(body)
        self.headers: dict[str, str] = {}

    def json(self) -> object:
        return self._body


class FakeSession:
    def __init__(self, *bodies: object) -> None:
        self.bodies = list(bodies)
        self.calls: list[tuple[str, dict]] = []

    def get(self, url: str, params: dict, timeout: float) -> FakeResponse:
        self.calls.append((url, params))
        body = self.bodies.pop(0)
        return body if isinstance(body, FakeResponse) else FakeResponse(body)

    def close(self) -> None:
        pass


def kline(t: int, close: float, close_ms: int, trades: int = 7) -> list:
    return [t * 1000, "1", "2", "0.5", str(close), "10.5", close_ms, "0", trades, "0", "0", "0"]


class BinanceClientTests(unittest.TestCase):
    def test_candles_skip_the_forming_one(self) -> None:
        t = utc(2026, 7, 15, 12)
        future_ms = 10 ** 15
        session = FakeSession([kline(t, 1.5, (t + 60) * 1000 - 1), kline(t + 60, 1.6, future_ms)])
        client = BinanceClient(session=session, base_url="https://x")   # type: ignore[arg-type]
        pages = list(client.candles("BTC_USD", "M1", t, t + 3600))
        self.assertEqual(pages, [[Bar(t, 1.0, 2.0, 0.5, 1.5, 7)]])
        url, params = session.calls[0]
        self.assertEqual(url, "https://x/api/v3/klines")
        self.assertEqual((params["symbol"], params["interval"], params["startTime"]), ("BTCUSDT", "1m", t * 1000))

    def test_recent_keeps_the_forming_one(self) -> None:
        t = utc(2026, 7, 15, 12)
        session = FakeSession([kline(t, 1.5, (t + 60) * 1000 - 1), kline(t + 60, 1.6, 10 ** 15)])
        client = BinanceClient(session=session, base_url="https://x")   # type: ignore[arg-type]
        self.assertEqual([done for _, done in client.recent("ETH_USD", "M1", t)], [True, False])

    def test_prices(self) -> None:
        session = FakeSession([{"symbol": "BTCUSDT", "price": "43000.5"}, {"symbol": "ETHUSDT", "price": "1300"}])
        client = BinanceClient(session=session, base_url="https://x")   # type: ignore[arg-type]
        ticks = client.prices(["BTC_USD", "ETH_USD"])
        self.assertEqual([(t.instrument, t.mid) for t in ticks], [("BTC_USD", 43000.5), ("ETH_USD", 1300.0)])

    def test_bad_request_is_not_retried(self) -> None:
        session = FakeSession(FakeResponse({"msg": "Invalid symbol"}, 400))
        client = BinanceClient(session=session, base_url="https://x")   # type: ignore[arg-type]
        with self.assertRaises(RuntimeError):
            client.recent("BTC_USD", "M1", 0)
        self.assertEqual(len(session.calls), 1)


class MarketClientTests(unittest.TestCase):
    def test_routes_by_source(self) -> None:
        oanda, binance = mock.MagicMock(), mock.MagicMock()
        client = MarketClient(lambda: oanda, lambda: binance)
        with mock.patch("market.source.oanda_status", return_value={"configured": True}):
            client.recent("BTC_USD", "M1", 0)
            client.recent("XAU_USD", "M1", 0)
        binance.recent.assert_called_once_with("BTC_USD", "M1", 0, "M")
        oanda.recent.assert_called_once_with("XAU_USD", "M1", 0, "M")

    def test_crypto_needs_no_oanda_token(self) -> None:
        binance = mock.MagicMock()
        client = MarketClient(mock.MagicMock(side_effect=AssertionError("no OANDA")), lambda: binance)
        with mock.patch("market.source.oanda_status", return_value={"configured": False}):
            client.recent("ETH_USD", "M1", 0)
            with self.assertRaises(RuntimeError):
                client.recent("EUR_USD", "M1", 0)


class QuoteTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.tmp.name) / "q.db")

    def tearDown(self) -> None:
        self.store.close()
        self.tmp.cleanup()

    def test_change_against_the_previous_utc_day(self) -> None:
        self.store.upsert("BTC_USD", "M1", "M", [Bar(utc(2026, 7, 14, 23, 59), 1, 1, 1, 100.0, 1),
                                                 Bar(utc(2026, 7, 15, 10, 0), 1, 1, 1, 105.0, 1)])
        q = quote(self.store, "BTC_USD", None)
        self.assertEqual((q.price, q.prev_close), (105.0, 100.0))
        self.assertAlmostEqual(q.change_pct or 0, 5.0)

    def test_newer_tick_wins(self) -> None:
        self.store.upsert("BTC_USD", "M1", "M", [Bar(utc(2026, 7, 14, 23, 59), 1, 1, 1, 100.0, 1)])
        q = quote(self.store, "BTC_USD", Tick("BTC_USD", utc(2026, 7, 15, 1), 90.0))
        self.assertEqual((q.price, q.prev_close), (90.0, 100.0))

    def test_nothing_synced(self) -> None:
        self.assertIsNone(quote(self.store, "ETH_USD", None).price)


if __name__ == "__main__":
    unittest.main()
