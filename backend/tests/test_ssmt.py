"""SSMT against hand-built M30 bars (90-minute quarters = 3 bars each), worked out by hand.

Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import tempfile
import unittest
from datetime import UTC, datetime
from pathlib import Path

from indicators.registry import IndicatorRequest
from indicators.ssmt import compute_ssmt, quarter_of
from market.bars import Bar
from market.store import Store

M30 = 1800
# Monday 2026-07-13 18:00 New York (EDT) = 22:00 UTC: start of the Asia session, Q1.
T0 = int(datetime(2026, 7, 13, 22, tzinfo=UTC).timestamp())


def utc(y: int, mo: int, d: int, h: int, mi: int = 0) -> int:
    return int(datetime(y, mo, d, h, mi, tzinfo=UTC).timestamp())


class QuarterIndexTests(unittest.TestCase):
    def test_90m(self) -> None:
        self.assertEqual(quarter_of(T0, 5400), (0, 0))                      # 18:00 NY
        self.assertEqual(quarter_of(T0 + 5400, 5400), (0, 1))               # 19:30 NY
        self.assertEqual(quarter_of(T0 + 5400 - 60, 5400), (0, 0))          # 19:29 NY
        self.assertEqual(quarter_of(utc(2026, 7, 14, 4), 5400), (1, 0))     # 00:00 NY: London session
        self.assertEqual(quarter_of(utc(2026, 7, 14, 21, 59), 5400), (3, 3))  # 17:59 NY

    def test_daily(self) -> None:
        self.assertEqual(quarter_of(T0, 21600), (0, 0))                     # 18:00 NY Asia
        self.assertEqual(quarter_of(utc(2026, 7, 14, 4), 21600), (0, 1))    # 00:00 NY London
        self.assertEqual(quarter_of(utc(2026, 7, 14, 10), 21600), (0, 2))   # 06:00 NY NY AM
        self.assertEqual(quarter_of(utc(2026, 7, 14, 16), 21600), (0, 3))   # 12:00 NY NY PM

    def test_winter_uses_new_york_clock(self) -> None:
        # 2026-01-12 18:00 EST = 23:00 UTC
        self.assertEqual(quarter_of(utc(2026, 1, 12, 23), 5400), (0, 0))


class SsmtTests(unittest.TestCase):
    # (o, h, l, c). Q1 = bars 0-2, Q2 = 3-5, Q3 = 6-8.
    gold = [(9, 10, 8, 9)] * 3 + [(9, 10.5, 8.5, 10), (10, 11, 8.6, 10.5), (10.5, 10.6, 8.7, 10)] \
        + [(10, 10.8, 8.6, 10)] * 3
    silver = [(19, 20, 18, 19)] * 3 + [(19, 19.5, 18.5, 19), (19, 19.8, 18.6, 19.5), (19.5, 19.6, 18.7, 19)] \
        + [(19, 19.7, 18.6, 19)] * 3

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.tmp.name) / "t.db")
        for inst, rows in (("XAU_USD", self.gold), ("XAG_USD", self.silver)):
            self.store.upsert(inst, "M30", "M", [Bar(T0 + i * M30, *r, 1) for i, r in enumerate(rows)])
            self.store.set_coverage(inst, "M30", "M", T0, T0 + len(rows) * M30)

    def tearDown(self) -> None:
        self.store.close()
        self.tmp.cleanup()

    def run_ssmt(self, tf: str = "M30", **params: object) -> list:
        return compute_ssmt(self.store, IndicatorRequest("XAU_USD", tf, T0, T0 + 9 * M30, ("XAG_USD",), dict(params)))

    def test_closed_quarter_signal(self) -> None:
        marks = [o for o in self.run_ssmt() if o.type == "marker" and "canlı" not in (o.tooltip or "")]
        self.assertEqual(len(marks), 1)
        m = marks[0]
        self.assertEqual((m.side, m.price, m.tooltip), ("bear", 11, "Q1→Q2 SSMT — Silver"))
        self.assertEqual(m.anchor_time, T0 + 4 * M30)                 # the Q2 bar that made 11
        self.assertEqual((m.time_start, m.time_end), (T0 + 3 * M30, T0 + 6 * M30))
        self.assertEqual(m.created_at, T0 + 7 * M30)                  # close of the first Q3 bar
        self.assertIsNone(m.removed_at)

    def test_live_signal_appears_then_goes(self) -> None:
        live = [o for o in self.run_ssmt() if o.type == "marker" and "canlı" in (o.tooltip or "")]
        self.assertEqual(len(live), 1)
        self.assertEqual(live[0].tooltip, "Q1→Q2 SSMT (canlı) — Silver")
        self.assertEqual(live[0].created_at, T0 + 5 * M30)            # bar 4 makes 11 while silver stays below 20
        self.assertEqual(live[0].removed_at, T0 + 7 * M30)            # Q3 starts: the live mark is deleted

    def test_quarter_boxes(self) -> None:
        boxes = [o for o in self.run_ssmt() if o.type == "box" and o.tooltip != "canlı"]
        self.assertEqual([(b.text, b.price_top, b.price_bottom) for b in boxes], [("Q1", 10, 8), ("Q2", 11, 8.5)])
        live = [o for o in self.run_ssmt() if o.type == "box" and o.tooltip == "canlı" and o.removed_at is None]
        self.assertEqual([(b.text, b.price_top) for b in live], [("Q3", 10.8)])

    def test_symmetric_label(self) -> None:
        marks = [o for o in self.run_ssmt(ssmt_symmetric=True) if o.type == "marker" and o.removed_at is None]
        self.assertEqual(marks[0].tooltip, "Q1→Q2 SSMT (simmetrik) — Silver")

    def test_daily_mode_has_no_quarter_change_here(self) -> None:
        # nine 30-minute bars from 18:00 stay inside the first 6-hour quarter: nothing closes
        out = self.run_ssmt(ssmt_mode="daily")
        self.assertEqual([o.type for o in out if o.removed_at is None], ["box"])

    def test_only_below_1h(self) -> None:
        self.assertEqual(self.run_ssmt(tf="H1"), [])


if __name__ == "__main__":
    unittest.main()
