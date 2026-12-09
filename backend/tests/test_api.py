"""API and series tests against a temporary SQLite store filled with synthetic bars.

Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import os
import tempfile
import unittest
from datetime import UTC, datetime
from pathlib import Path

from fastapi.testclient import TestClient

from market.bars import Bar
from market.store import Store

# Monday 2026-07-13 17:00 NY (21:00 UTC) .. 3 full trading days of M1, then 2h37m more.
START = int(datetime(2026, 7, 13, 21, tzinfo=UTC).timestamp())
MINUTES = 3 * 24 * 60 + 157


def m1_bars() -> list[Bar]:
    return [Bar(START + i * 60, 100 + i % 11, 102 + i % 11, 99 + i % 11, 101 + i % 11, 2) for i in range(MINUTES)]


class ApiTests(unittest.TestCase):
    tmp: tempfile.TemporaryDirectory
    client: TestClient

    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = tempfile.TemporaryDirectory()
        path = Path(cls.tmp.name) / "test.db"
        os.environ["MARKET_DB_PATH"] = str(path)
        bars = m1_bars()
        with Store(path) as s:
            s.upsert("XAU_USD", "M1", "M", bars)
            s.set_coverage("XAU_USD", "M1", "M", START, bars[-1].time + 60)
            # A native H1 series for the partner, so H1 comes from OANDA and H2 from H1.
            h1 = [Bar(START + k * 3600, 10, 12, 9, 11, 5) for k in range(48)]
            s.upsert("XAG_USD", "H1", "M", h1)
            s.set_coverage("XAG_USD", "H1", "M", START, h1[-1].time + 3600)
        from api.main import app
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client.close()
        os.environ.pop("MARKET_DB_PATH", None)
        cls.tmp.cleanup()

    def get(self, path: str, **params: object):  # noqa: ANN201
        return self.client.get(path, params=params)

    # --- /api/health, /api/instruments

    def test_health(self) -> None:
        self.assertEqual(self.get("/api/health").json(), {"status": "ok"})

    def test_instruments(self) -> None:
        body = self.get("/api/instruments").json()
        by_id = {i["id"]: i for i in body["instruments"]}
        gold = by_id["XAU_USD"]
        self.assertTrue(gold["is_main"])
        self.assertEqual([p["instrument"] for p in gold["partners"]], ["XAG_USD", "XCU_USD", "XAU_EUR"])
        self.assertEqual([p["name"] for p in gold["partners"]], ["Silver", "Copper", "XAUEUR"])
        self.assertEqual(gold["timeframes"], ["S5", "S10", "S15", "S30", "S45", "M1", "M2", "M3", "M5", "M10", "M15", "M30", "M45", "H1", "M90", "H2", "H3", "H4", "H6", "H8", "D", "W", "MN1", "MN3", "MN6", "MN12"])
        self.assertEqual(gold["series"][0]["tf"], "M1")
        self.assertEqual(gold["series"][0]["bars"], MINUTES)
        self.assertEqual(by_id["XAG_USD"]["timeframes"], ["S5", "S10", "S15", "S30", "S45", "H1", "H2", "H3", "H4", "H6", "H8", "D", "W", "MN1", "MN3", "MN6", "MN12"])
        self.assertEqual(by_id["NAS100_USD"]["timeframes"], [])
        self.assertEqual([p["instrument"] for p in by_id["NAS100_USD"]["partners"]], ["SPX500_USD", "US30_USD"])

    # --- /api/candles

    def test_native_last_bars_and_paging_left(self) -> None:
        body = self.get("/api/candles", instrument="XAU_USD", tf="M1", limit=10).json()
        self.assertEqual(body["source"], "oanda:M1")
        self.assertEqual(len(body["bars"]), 10)
        self.assertEqual(body["bars"][-1]["time"], START + (MINUTES - 1) * 60)
        self.assertTrue(body["has_more"])
        older = self.get("/api/candles", instrument="XAU_USD", tf="M1", limit=10, to=body["bars"][0]["time"]).json()
        self.assertEqual(older["bars"][-1]["time"], body["bars"][0]["time"] - 60)

    def test_paging_reaches_the_start(self) -> None:
        body = self.get("/api/candles", instrument="XAU_USD", tf="M1", limit=5, to=START + 300).json()
        self.assertEqual([b["time"] for b in body["bars"]], [START + i * 60 for i in range(5)])
        self.assertFalse(body["has_more"])

    def test_resampled_m5_with_forming_last_bar(self) -> None:
        body = self.get("/api/candles", instrument="XAU_USD", tf="M5", limit=3).json()
        self.assertEqual(body["source"], "resampled:M1")
        times = [b["time"] for b in body["bars"]]
        self.assertTrue(all(t % 300 == 0 for t in times))
        # data ends 2h37m into the day: the 2h35m bucket has 2 of 5 minutes -> still forming
        self.assertEqual(times[-1], START + 3 * 86400 + 155 * 60)
        self.assertFalse(body["bars"][-1]["complete"])
        self.assertTrue(body["bars"][0]["complete"])

    def test_resampled_h4_is_new_york_aligned(self) -> None:
        body = self.get("/api/candles", instrument="XAU_USD", tf="H4", limit=100).json()
        hours_ny = {datetime.fromtimestamp(b["time"], UTC).hour - 4 for b in body["bars"]}  # EDT = UTC-4
        self.assertEqual({h % 24 for h in hours_ny}, {17, 21, 1, 5, 9, 13})
        self.assertEqual(len(body["bars"]), 3 * 6 + 1)
        self.assertEqual(sum(b["complete"] for b in body["bars"]), 18)

    def test_resampled_h4_values(self) -> None:
        bar = self.get("/api/candles", instrument="XAU_USD", tf="H4", limit=100).json()["bars"][0]
        first = m1_bars()[:240]
        self.assertEqual((bar["open"], bar["high"], bar["low"], bar["close"], bar["volume"]),
                         (first[0].open, max(b.high for b in first), min(b.low for b in first),
                          first[-1].close, 480))

    def test_from_to_window(self) -> None:
        body = self.get("/api/candles", instrument="XAU_USD", tf="M15", **{"from": START + 3600, "to": START + 7200}).json()
        self.assertEqual([b["time"] for b in body["bars"]], [START + 3600 + k * 900 for k in range(4)])

    def test_h1_prefers_native_and_h2_uses_h1(self) -> None:
        self.assertEqual(self.get("/api/candles", instrument="XAG_USD", tf="H1").json()["source"], "oanda:H1")
        self.assertEqual(self.get("/api/candles", instrument="XAG_USD", tf="H2").json()["source"], "resampled:H1")

    def test_candle_errors(self) -> None:
        self.assertEqual(self.get("/api/candles", instrument="FOO", tf="M1").status_code, 400)
        self.assertEqual(self.get("/api/candles", instrument="XAU_USD", tf="M7").status_code, 400)
        self.assertEqual(self.get("/api/candles", instrument="XAU_USD", tf="M1", **{"from": 10, "to": 5}).status_code, 400)
        self.assertEqual(self.get("/api/candles", instrument="NAS100_USD", tf="M1").status_code, 404)
        self.assertEqual(self.get("/api/candles", instrument="XAU_USD", tf="M1", limit=0).status_code, 422)
        self.assertEqual(self.get("/api/candles", instrument="XAU_USD", tf="M1", limit=5001).status_code, 422)

    # --- /api/indicators

    def test_indicators_without_modules(self) -> None:
        body = self.get("/api/indicators", instrument="XAU_USD", tf="H1", **{"from": START, "to": START + 86400}).json()
        self.assertEqual(body["objects"], [])
        self.assertEqual(body["partners"], ["XAG_USD", "XCU_USD", "XAU_EUR"])

    def test_indicator_errors(self) -> None:
        window = {"from": START, "to": START + 86400}
        r = self.get("/api/indicators", instrument="XAU_USD", tf="H1", modules="dfr", **window)
        self.assertEqual(r.status_code, 400)
        self.assertIn("not yet ported", r.json()["detail"])
        r = self.get("/api/indicators", instrument="XAU_USD", tf="H1", partners="SPX500_USD", **window)
        self.assertEqual(r.status_code, 400)
        self.assertEqual(self.get("/api/indicators", instrument="XAU_USD", tf="H1").status_code, 422)


if __name__ == "__main__":
    unittest.main()
