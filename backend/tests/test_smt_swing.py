"""SMT (Swing) against hand-built H1 bars (zsLen 3, min 3, max 15), worked out by hand.

Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import tempfile
import unittest
from datetime import UTC, datetime
from pathlib import Path

from indicators.registry import IndicatorRequest
from indicators.smt_swing import compute_smt_swing, pivots
from market.bars import Bar
from market.store import Store

H1 = 3600
T0 = int(datetime(2026, 7, 13, 21, tzinfo=UTC).timestamp())
N = 26


def flat(base: float, spikes: dict[int, float]) -> list[float]:
    return [spikes.get(i, base) for i in range(N)]


class PivotTests(unittest.TestCase):
    def test_strict_left_equal_right(self) -> None:
        v = [1, 2, 3, 5, 3, 2, 1, 1, 1]
        self.assertEqual(pivots(v, 3, True)[6], 5)          # pivot at 3, known at 6
        eq = [1, 2, 3, 5, 5, 2, 1, 1, 1, 1]                 # equal highs at 3 and 4
        out = pivots(eq, 3, True)
        self.assertEqual(out[6], 5)                         # the left one is the pivot
        self.assertIsNone(out[7])                           # the right one is not (left neighbour equal)

    def test_na_in_window(self) -> None:
        self.assertIsNone(pivots([1, None, 3, 5, 3, 2, 1], 3, True)[6])


class SmtSwingTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.tmp.name) / "t.db")

    def tearDown(self) -> None:
        self.store.close()
        self.tmp.cleanup()

    def put(self, inst: str, highs: list[float], lows: list[float]) -> None:
        bars = [Bar(T0 + i * H1, (h + lo) / 2, h, lo, (h + lo) / 2, 1) for i, (h, lo) in enumerate(zip(highs, lows))]
        self.store.upsert(inst, "H1", "M", bars)
        self.store.set_coverage(inst, "H1", "M", T0, T0 + N * H1)

    def run_smt(self, tf: str = "H1") -> list:
        return compute_smt_swing(self.store, IndicatorRequest("XAU_USD", tf, T0, T0 + N * H1, ("XAG_USD",), {}))

    def test_bearish_confirmed(self) -> None:
        # gold: swing highs 20 (bar 5) -> 22 (bar 12); silver: 40 -> 39 on the same bars
        self.put("XAU_USD", flat(10, {5: 20, 12: 22}), flat(5, {}))
        self.put("XAG_USD", flat(30, {5: 40, 12: 39}), flat(25, {}))
        out = self.run_smt()
        marks = [o for o in out if o.type == "marker"]
        self.assertEqual(len(marks), 1)
        m = marks[0]
        self.assertEqual((m.side, m.price, m.text), ("bear", 22, "Silver"))
        self.assertEqual(m.anchor_time, T0 + 12 * H1)
        self.assertEqual(m.created_at, T0 + 19 * H1)           # evaluated on bar 18 = pivot + 2*zsLen
        lines = [o for o in out if o.type == "line" and not o.dashed]
        self.assertEqual([(o.time_start, o.price, o.time_end, o.price_end) for o in lines],
                         [(T0 + 5 * H1, 20, T0 + 12 * H1, 22)])

    def test_bullish_confirmed(self) -> None:
        # gold: swing lows 5 (bar 5) -> 3 (bar 12); silver: 25 -> 26
        self.put("XAU_USD", flat(10, {}), flat(8, {5: 5, 12: 3}))
        self.put("XAG_USD", flat(30, {}), flat(28, {5: 25, 12: 26}))
        marks = [o for o in self.run_smt() if o.type == "marker"]
        self.assertEqual([(m.side, m.price, m.text) for m in marks], [("bull", 3, "Silver")])

    def test_same_direction_is_no_smt(self) -> None:
        self.put("XAU_USD", flat(10, {5: 20, 12: 22}), flat(5, {}))
        self.put("XAG_USD", flat(30, {5: 40, 12: 41}), flat(25, {}))
        self.assertEqual([o for o in self.run_smt() if o.type == "marker"], [])

    def test_too_far_apart(self) -> None:
        # 17 bars between the swings > max distance 15
        highs = [10.0] * 30
        highs[3], highs[20] = 20, 22
        p = [30.0] * 30
        p[3], p[20] = 40, 39
        global N
        old, N = N, 30
        try:
            self.put("XAU_USD", highs, [5.0] * 30)
            self.put("XAG_USD", p, [25.0] * 30)
            marks = [o for o in compute_smt_swing(self.store, IndicatorRequest(
                "XAU_USD", "H1", T0, T0 + 30 * H1, ("XAG_USD",), {})) if o.type == "marker"]
            self.assertEqual(marks, [])
        finally:
            N = old

    def test_only_on_15m_1h_4h(self) -> None:
        self.put("XAU_USD", flat(10, {5: 20, 12: 22}), flat(5, {}))
        self.assertEqual(self.run_smt(tf="M5"), [])


if __name__ == "__main__":
    unittest.main()
