"""Bar replay frames (market.replay) and GET /api/replay/frames."""
import os
import tempfile
import unittest
from datetime import UTC, datetime
from pathlib import Path

from fastapi.testclient import TestClient

from market.bars import Bar
from market.replay import replay_page
from market.resample import resample
from market.store import Store

# Monday 2026-07-13 17:00 NY (21:00 UTC), 2 trading days of M1.
START = int(datetime(2026, 7, 13, 21, tzinfo=UTC).timestamp())
MINUTES = 2 * 24 * 60


def price(i: int) -> float:
    return 100 + (i * 7) % 23


def m1() -> list[Bar]:
    return [Bar(START + i * 60, price(i), price(i) + 2, price(i) - 1, price(i) + 1, 1) for i in range(MINUTES)]


class ReplayTests(unittest.TestCase):
    tmp: tempfile.TemporaryDirectory
    store: Store

    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = tempfile.TemporaryDirectory()
        cls.path = Path(cls.tmp.name) / "test.db"
        cls.store = Store(cls.path)
        bars = m1()
        cls.store.upsert("XAU_USD", "M1", "M", bars)
        cls.store.set_coverage("XAU_USD", "M1", "M", START, bars[-1].time + 60)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.store.close()
        cls.tmp.cleanup()

    def test_minute_steps_grow_the_h1_candle_like_the_real_one(self) -> None:
        start = START + 90 * 60   # 30 minutes into an hour
        page = replay_page(self.store, "XAU_USD", "H1", "M1", start)
        self.assertEqual(page.bucket, START + 3600)
        h1 = {b.time: b for b in resample(m1(), "H1")}
        # base = the first 30 minutes of that hour only
        part = resample(m1()[60:90], "H1")[0]
        self.assertEqual((page.base.time, page.base.high, page.base.low, page.base.close),
                         (part.time, part.high, part.low, part.close))
        self.assertFalse(page.base.complete)
        # after 30 more steps the hour is complete and equals the stored H1 candle
        f = page.frames[29]
        self.assertEqual(f.t, START + 120 * 60)
        self.assertTrue(f.complete)
        full = h1[START + 3600]
        self.assertEqual((f.open, f.high, f.low, f.close), (full.open, full.high, full.low, full.close))
        # no frame knows anything at or after its clock
        self.assertTrue(all(fr.time < fr.t for fr in page.frames))
        self.assertIsNone(page.next)
        self.assertEqual(len(page.frames), MINUTES - 90)

    def test_bigger_steps_and_paging(self) -> None:
        start = START + 7 * 60   # not on the M15 grid: the first step ends at the next quarter
        page = replay_page(self.store, "XAU_USD", "H4", "M15", start, page_minutes=100)
        self.assertEqual(page.frames[0].t, START + 15 * 60)
        self.assertTrue(all((f.t - START) % 900 == 0 for f in page.frames))
        # 100 minutes from :07 end with a partial quarter: the next page starts after the last frame
        self.assertEqual(page.frames[-1].t, START + 105 * 60)
        self.assertEqual(page.next, START + 105 * 60)
        again = replay_page(self.store, "XAU_USD", "H4", "M15", page.next, page_minutes=100)
        self.assertEqual(again.frames[0].t, START + 120 * 60)
        self.assertEqual(again.base.time, START)   # the H4 candle keeps growing across pages

    def test_step_longer_than_a_page_still_moves(self) -> None:
        page = replay_page(self.store, "XAU_USD", "D", "D", START, page_minutes=50)
        self.assertEqual(len(page.frames), 1)
        self.assertEqual(page.frames[0].t, START + 50 * 60)
        self.assertEqual(page.next, START + 50 * 60)

    def test_api(self) -> None:
        os.environ["MARKET_DB_PATH"] = str(self.path)
        try:
            from api.main import app
            with TestClient(app) as client:
                r = client.get("/api/replay/frames",
                               params={"instrument": "XAU_USD", "tf": "M5", "step": "M1", "start": START + 120})
                self.assertEqual(r.status_code, 200)
                body = r.json()
                self.assertEqual(body["bucket"], START)
                self.assertEqual(body["frames"][0]["t"], START + 180)
                self.assertEqual(body["frames"][2]["complete"], True)
                bad = client.get("/api/replay/frames",
                                 params={"instrument": "XAU_USD", "tf": "M5", "step": "H1", "start": START})
                self.assertEqual(bad.status_code, 400)
        finally:
            os.environ.pop("MARKET_DB_PATH", None)


if __name__ == "__main__":
    unittest.main()
