"""Live data: forming bar from ticks, official candle replacement, auto sync, the SSE event loop.

No network: OANDA is a fake. Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import asyncio
import json
import os
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

from market.bars import Bar
from market.live import AutoSync, LiveBar, LiveSeries, PriceHub, _aggregate, fetch_recent
from market.oanda import Tick
from market.resample import bucket_start
from market.store import Store
from market.sync import SYNC_LOCK

T0 = 1_717_000_000 - 1_717_000_000 % 3600   # a whole UTC hour


def tick(t: float, mid: float, instrument: str = "XAU_USD") -> Tick:
    return Tick(instrument, t, mid)


class LiveSeriesTests(unittest.TestCase):
    def test_ticks_build_and_close_the_forming_bar(self) -> None:
        s = LiveSeries("XAU_USD", "M1")
        out = s.apply([tick(T0 + 1, 10), tick(T0 + 20, 12), tick(T0 + 30, 9), tick(T0 + 50, 11)], now=100.0)
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0].out(), {"time": T0, "open": 10, "high": 12, "low": 9, "close": 11, "volume": 4,
                                        "complete": False})
        self.assertIsNone(s.official_due)

        out = s.apply([tick(T0 + 61, 13)], now=200.0)
        self.assertEqual([(b.time, b.complete) for b in out], [(T0, True), (T0 + 60, False)])
        self.assertEqual(out[1].open, 13)
        self.assertEqual(s.official_due, (203.0, T0))   # OANDA's candle asked for 3 s later

    def test_old_tick_is_ignored_and_no_ticks_changes_nothing(self) -> None:
        s = LiveSeries("XAU_USD", "M1")
        s.apply([tick(T0 + 70, 5)])
        self.assertEqual(s.apply([tick(T0 + 10, 99)]), [])
        self.assertEqual(s.apply([]), [])
        self.assertEqual(s.forming.high, 5)

    def test_merge_keeps_tick_extremes_of_the_forming_bar(self) -> None:
        s = LiveSeries("XAU_USD", "M1")
        s.apply([tick(T0 + 1, 10), tick(T0 + 2, 15), tick(T0 + 3, 8)])
        official = [LiveBar(T0 - 60, 1, 2, 0.5, 1, 5, True), LiveBar(T0, 10, 14, 9, 12, 3, False)]
        sent = s.merge(official)
        self.assertEqual(sent[-1].high, 15)
        self.assertEqual(sent[-1].low, 8)
        self.assertIs(s.forming, sent[-1])

    def test_merge_of_only_closed_bars_drops_the_forming_one(self) -> None:
        s = LiveSeries("XAU_USD", "M1")
        s.apply([tick(T0 + 1, 10)])
        s.merge([LiveBar(T0, 10, 11, 9, 10, 3, True)])
        self.assertIsNone(s.forming)

    def test_h4_buckets_follow_new_york(self) -> None:
        s = LiveSeries("XAU_USD", "H4")
        t = T0 + 1234
        s.apply([tick(t, 1)])
        self.assertEqual(s.forming.time, bucket_start(t, "H4"))


class FakeClient:
    def __init__(self, rows: list[tuple[Bar, bool]] | None = None) -> None:
        self.rows = rows or []
        self.calls: list[tuple[str, str, int]] = []
        self.closed = False

    def __enter__(self) -> "FakeClient":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def close(self) -> None:
        self.closed = True

    def recent(self, instrument: str, granularity: str, start: int, price: str = "M", count: int = 5000):  # noqa: ANN201
        self.calls.append((instrument, granularity, start))
        return [r for r in self.rows if r[0].time >= start]

    def candles(self, instrument: str, granularity: str, start: int, end: int, price: str = "M"):  # noqa: ANN201
        self.calls.append((instrument, granularity, start))
        t = start - start % 60
        page = []
        while t + 60 <= end:
            if t >= start:
                page.append(Bar(t, 1, 2, 0.5, 1.5, 1))
            t += 60
        if page:
            yield page


class FetchRecentTests(unittest.TestCase):
    def test_native_timeframe_passes_oanda_candles_through(self) -> None:
        rows = [(Bar(T0, 1, 2, 0, 1, 1), True), (Bar(T0 + 60, 1, 3, 0, 2, 1), False)]
        client = FakeClient(rows)
        bars = fetch_recent(client, "XAU_USD", "M1", T0, now=T0 + 90)   # type: ignore[arg-type]
        self.assertEqual([(b.time, b.complete) for b in bars], [(T0, True), (T0 + 60, False)])
        self.assertEqual(client.calls, [("XAU_USD", "M1", T0)])

    def test_m3_is_built_from_m1(self) -> None:
        rows = [(Bar(T0 + i * 60, 10 + i, 20 + i, 5 - i, 11 + i, 1), i < 4) for i in range(5)]
        bars = _aggregate(rows, "M3", 60)
        self.assertEqual([(b.time, b.complete) for b in bars], [(T0, True), (T0 + 180, False)])
        self.assertEqual((bars[0].open, bars[0].high, bars[0].low, bars[0].close, bars[0].volume), (10, 22, 3, 13, 3))
        self.assertEqual((bars[1].open, bars[1].close), (13, 15))

    def test_a_very_old_since_is_clipped(self) -> None:
        client = FakeClient()
        fetch_recent(client, "XAU_USD", "M1", 0, now=T0)   # type: ignore[arg-type]
        self.assertEqual(client.calls[0][2], T0 - 4000 * 60)


class PriceHubTests(unittest.TestCase):
    def test_after_returns_only_new_ticks_of_that_instrument(self) -> None:
        hub = PriceHub(client_factory=FakeClient, instruments=("XAU_USD", "XAG_USD"))   # type: ignore[arg-type]
        hub.push(tick(1, 1))
        _, seq = hub.after("XAU_USD", 0)
        hub.push(tick(2, 2))
        hub.push(tick(3, 3, "XAG_USD"))
        hub.push(tick(4, 4, "EUR_USD"))     # not subscribed: dropped
        ticks, seq2 = hub.after("XAU_USD", seq)
        self.assertEqual([t.mid for t in ticks], [2])
        self.assertEqual(seq2, 3)
        self.assertEqual(hub.after("XAU_USD", seq2)[0], [])
        self.assertEqual(hub.status()["last_tick"], 3)


class AutoSyncTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Path(self.tmp.name) / "t.db"
        self.env = mock.patch.dict(os.environ, {"MARKET_DB_PATH": str(self.db), "OANDA_API_TOKEN": "x" * 20})
        self.env.start()

    def tearDown(self) -> None:
        self.env.stop()
        self.tmp.cleanup()

    def test_fills_what_closed_since_the_last_sync(self) -> None:
        with Store(self.db) as s:
            s.upsert("XAU_USD", "M1", "M", [Bar(T0, 1, 2, 0.5, 1.5, 1)])
            s.set_coverage("XAU_USD", "M1", "M", T0, T0 + 60)
            s.upsert("XAU_USD", "H1", "M", [Bar(T0, 1, 2, 0.5, 1.5, 1)])
            s.set_coverage("XAU_USD", "H1", "M", T0, T0 + 3600)
        client = FakeClient()
        auto = AutoSync(client_factory=lambda: client)   # type: ignore[arg-type,return-value]
        written = auto.tick(now=T0 + 10 * 60 + 5)
        self.assertEqual(written, 9)                      # M1 bars T0+60 .. T0+540; H1 not closed yet
        self.assertEqual([c[1] for c in client.calls], ["M1"])
        self.assertTrue(client.closed)
        with Store(self.db) as s:
            self.assertEqual(s.coverage("XAU_USD", "M1", "M"), (T0, T0 + 600))
        self.assertEqual(auto.status()["written"], 9)

    def test_skips_while_a_data_page_sync_holds_the_lock(self) -> None:
        auto = AutoSync(client_factory=FakeClient)   # type: ignore[arg-type]
        with SYNC_LOCK:
            self.assertEqual(auto.tick(now=T0), 0)
        self.assertIsNone(auto.status()["last_run"])

    def test_nothing_without_a_token(self) -> None:
        with mock.patch.dict(os.environ, {"OANDA_API_TOKEN": ""}):
            self.assertEqual(AutoSync(client_factory=FakeClient).tick(now=T0), 0)   # type: ignore[arg-type]


class FakeRequest:
    def __init__(self, polls: int) -> None:
        self.polls = polls

    async def is_disconnected(self) -> bool:
        self.polls -= 1
        return self.polls < 0


class StreamEventTests(unittest.TestCase):
    def test_sends_oanda_bars_then_tick_updates(self) -> None:
        import api.routes_live as routes_live
        routes_live._answers.clear()
        hub = PriceHub(instruments=("XAU_USD",))
        fetched = [LiveBar(T0 - 60, 1, 2, 0.5, 1.5, 5, True), LiveBar(T0, 1.5, 1.6, 1.4, 1.5, 2, False)]
        fed = threading.Event()

        async def collect() -> list[dict]:
            out = []
            async for chunk in routes_live.live_events(FakeRequest(6), "XAU_USD", "M1", T0 - 60):   # type: ignore[arg-type]
                out.append(json.loads(chunk.removeprefix("data: ").strip()))
                if out[-1]["type"] == "bars" and not fed.is_set():
                    hub.push(tick(T0 + 30, 1.9))
                    fed.set()
            return out

        with mock.patch.object(routes_live, "hub", hub), \
                mock.patch.object(routes_live, "_fetch", lambda *_: [LiveBar(**vars(b)) for b in fetched]), \
                mock.patch.object(routes_live, "POLL", 0.01), \
                mock.patch.dict(os.environ, {"OANDA_API_TOKEN": "x" * 20}):
            events = asyncio.run(collect())

        kinds = [e["type"] for e in events]
        self.assertEqual(kinds[:2], ["hello", "bars"])
        self.assertEqual([b["time"] for b in events[1]["bars"]], [T0 - 60, T0])
        updates = [e["bar"] for e in events if e["type"] == "bar"]
        self.assertEqual(updates[-1], {"time": T0, "open": 1.5, "high": 1.9, "low": 1.4, "close": 1.9, "volume": 3,
                                       "complete": False})
        self.assertIn("status", kinds)


class SharedFetchTests(unittest.TestCase):
    def setUp(self) -> None:
        import api.routes_live as routes_live
        self.rl = routes_live
        routes_live._answers.clear()

    def test_many_charts_one_request(self) -> None:
        calls: list[tuple] = []
        gate = threading.Event()

        def slow_fetch(*args):  # noqa: ANN002
            calls.append(args)
            gate.wait(2)
            return [LiveBar(T0, 1, 2, 0.5, 1.5, 5, False)]

        results: list[list[LiveBar]] = []
        with mock.patch.object(self.rl, "_fetch", slow_fetch):
            threads = [threading.Thread(target=lambda: results.append(self.rl._shared_fetch("XAU_USD", "M1", T0)))
                       for _ in range(8)]
            for t in threads:
                t.start()
            time_limit = threading.Event()
            time_limit.wait(0.2)        # all eight are waiting on the first one's request
            gate.set()
            for t in threads:
                t.join()
            results.append(self.rl._shared_fetch("XAU_USD", "M1", T0))   # within SHARE_SECONDS: no new request
        self.assertEqual(len(calls), 1)
        self.assertEqual(len(results), 9)
        # every chart gets its own bars: one chart's edits never reach another's
        results[0][0].high = 99
        self.assertEqual(results[1][0].high, 2)

    def test_failure_is_not_kept(self) -> None:
        def broken(*_):  # noqa: ANN002
            raise RuntimeError("down")

        with mock.patch.object(self.rl, "_fetch", broken):
            with self.assertRaises(RuntimeError):
                self.rl._shared_fetch("XAU_USD", "M1", T0)
        with mock.patch.object(self.rl, "_fetch", lambda *_: []):
            self.assertEqual(self.rl._shared_fetch("XAU_USD", "M1", T0), [])


if __name__ == "__main__":
    unittest.main()
