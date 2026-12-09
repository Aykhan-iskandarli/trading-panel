"""Second bars: fetched on demand from OANDA's S5, folded into 10s..45s, OANDA's 1s recorded from ticks."""
import os
import tempfile
import time
import unittest
from pathlib import Path

from market import seconds
from market.bars import Bar
from market.oanda import Tick
from market.series import get_bars


class FakeClient:
    """OANDA's S5 candles: one every 5 seconds, every minute of the day."""

    calls: list[tuple[str, int, int]] = []

    def __enter__(self) -> "FakeClient":
        return self

    def __exit__(self, *_: object) -> None:
        pass

    def close(self) -> None:
        pass

    def candles(self, instrument: str, granularity: str, start: int, end: int, price: str = "M"):
        FakeClient.calls.append((granularity, start, end))
        t = start - start % 5 + (5 if start % 5 else 0)
        page: list[Bar] = []
        while t < end and t + 5 <= time.time():
            page.append(Bar(t, 1.0 + t % 7, 2.0 + t % 7, 0.5, 1.5, 1))
            t += 5
            if len(page) == 5000:
                yield page
                page = []
        if page:
            yield page


class FakeHub:
    def __init__(self, ticks: list[Tick]) -> None:
        self.ticks = list(enumerate(ticks, 1))

    def seq(self) -> int:
        return len(self.ticks)

    def after(self, instrument: str, seq: int, upto: int | None = None):
        top = len(self.ticks) if upto is None else upto
        return [t for n, t in self.ticks if seq < n <= top and t.instrument == instrument], top


class SecondsTests(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = tempfile.TemporaryDirectory()
        os.environ["MARKET_SECONDS_DB_PATH"] = str(Path(self.dir.name) / "seconds.db")
        seconds._pruned.clear()
        FakeClient.calls = []

    def tearDown(self) -> None:
        os.environ.pop("MARKET_SECONDS_DB_PATH", None)
        self.dir.cleanup()

    def test_s5_fetched_on_demand_then_from_the_store(self) -> None:
        res = seconds.get_bars("XAU_USD", "S5", limit=300, client_factory=FakeClient)
        self.assertEqual(len(res.bars), 300)
        self.assertTrue(res.source.native)
        self.assertTrue(res.has_more)
        self.assertTrue(all(b.time % 5 == 0 for b in res.bars))
        calls = len(FakeClient.calls)
        seconds.get_bars("XAU_USD", "S5", limit=300, client_factory=FakeClient)
        self.assertEqual(len(FakeClient.calls), calls)   # stored: no new request

    def test_45s_folded_from_s5_and_older_page(self) -> None:
        res = seconds.get_bars("XAU_USD", "S45", limit=100, client_factory=FakeClient)
        self.assertEqual(len(res.bars), 100)
        self.assertEqual(res.source.tf, "S5")
        self.assertTrue(all(b.time % 45 == 0 for b in res.bars))
        older = seconds.get_bars("XAU_USD", "S45", end=res.bars[0].time, limit=100, client_factory=FakeClient)
        self.assertEqual(len(older.bars), 100)
        self.assertEqual(older.bars[-1].time + 45, res.bars[0].time)

    def test_dispatch_from_series_and_unknown_source(self) -> None:
        with self.assertRaises(LookupError):
            seconds.get_bars("MGC1", "S5", client_factory=FakeClient)   # Databento: no seconds
        self.assertIsNone(seconds.base_of("MGC1", "S5"))
        self.assertEqual(seconds.base_of("BTC_USD", "S15"), "S1")
        self.assertEqual(seconds.base_of("EUR_USD", "S1"), "S1")
        self.assertTrue(seconds.recorded("EUR_USD", "S1"))
        self.assertFalse(seconds.recorded("BTC_USD", "S1"))
        # series.get_bars hands second timeframes to the seconds store
        with self.assertRaises(LookupError):
            get_bars(object(), "EUR_USD", "S1")   # nothing recorded yet

    def test_recorder_builds_1s_bars_from_ticks(self) -> None:
        t0 = int(time.time()) - 60
        ticks = [Tick("EUR_USD", t0 + 0.1, 1.10), Tick("EUR_USD", t0 + 0.5, 1.12), Tick("EUR_USD", t0 + 0.9, 1.09),
                 Tick("EUR_USD", t0 + 2.2, 1.11), Tick("XAU_USD", t0 + 1.0, 2000.0)]
        hub = FakeHub(ticks)
        rec = seconds.SecondRecorder(hub, instruments=("EUR_USD", "XAU_USD"))
        with seconds.SecondsStore(seconds.seconds_db()) as store:
            self.assertEqual(rec.step(store, 0), len(ticks))
            bars = store.read("EUR_USD", "S1")
            self.assertEqual([b.time for b in bars], [t0, t0 + 2])
            self.assertEqual((bars[0].open, bars[0].high, bars[0].low, bars[0].close, bars[0].volume),
                             (1.10, 1.12, 1.09, 1.09, 3))
            self.assertEqual(store.coverage("EUR_USD", "S1", "M"), (t0, t0 + 3))
        self.assertIn("S1", seconds.servable("EUR_USD"))
        self.assertNotIn("S1", seconds.servable("GBP_USD"))
        res = seconds.get_bars("EUR_USD", "S1", limit=10, client_factory=FakeClient)
        self.assertEqual(len(res.bars), 2)
        self.assertEqual(FakeClient.calls, [])   # recorded, never fetched

    def test_recorder_keeps_a_second_that_is_still_open(self) -> None:
        now = time.time()
        hub = FakeHub([Tick("EUR_USD", now - 0.2, 1.1)])
        rec = seconds.SecondRecorder(hub, instruments=("EUR_USD",))
        with seconds.SecondsStore(seconds.seconds_db()) as store:
            rec.step(store, 0, now=now)
            self.assertEqual(store.read("EUR_USD", "S1"), [])
            rec.step(store, 1, now=now + 5)
            self.assertEqual(len(store.read("EUR_USD", "S1")), 1)

    def test_prune_keeps_the_last_180_days(self) -> None:
        now = int(time.time())
        old, new = now - 200 * 86400, now - 86400
        with seconds.SecondsStore(seconds.seconds_db()) as store:
            store.upsert("EUR_USD", "S5", "M", [Bar(old, 1, 1, 1, 1, 1), Bar(new, 1, 1, 1, 1, 1)])
            store.set_coverage("EUR_USD", "S5", "M", old, new + 5)
            self.assertEqual(seconds.prune(store, "EUR_USD", "S5", now, force=True), 1)
            self.assertEqual([b.time for b in store.read("EUR_USD", "S5")], [new])
            self.assertEqual(store.coverage("EUR_USD", "S5", "M"), (seconds.floor_time(now), new + 5))


if __name__ == "__main__":
    unittest.main()
