"""SD and SMT-F against hand-built bars whose Pine result is worked out by hand in the comments.

Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import tempfile
import unittest
from datetime import UTC, datetime
from pathlib import Path

from indicators.registry import IndicatorRequest
from indicators.sd import compute_sd
from indicators.smt_fill import compute_smt_fill
from market.bars import Bar
from market.store import Store

H1, H4 = 3600, 14400
# Monday 2026-07-13 17:00 New York (EDT) = 21:00 UTC: a trading-day and H4 boundary.
T0 = int(datetime(2026, 7, 13, 21, tzinfo=UTC).timestamp())


def put(store: Store, instrument: str, tf: str, step: int, rows: list[tuple[float, float, float, float]]) -> None:
    bars = [Bar(T0 + i * step, o, h, l, c, 1) for i, (o, h, l, c) in enumerate(rows)]
    store.upsert(instrument, tf, "M", bars)
    store.set_coverage(instrument, tf, "M", T0, T0 + len(rows) * step)


def req(tf: str, end: int, partners: tuple[str, ...], **params: object) -> IndicatorRequest:
    return IndicatorRequest("XAU_USD", tf, T0, end, partners, dict(params))


class SdTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.tmp.name) / "t.db")
        # H4 candles (o, h, l, c). Candle 1 makes a higher high, candle 2 a lower low.
        put(self.store, "XAU_USD", "H4", H4, [(8, 10, 5, 9), (9, 12, 6, 11), (11, 11, 4, 5)])
        put(self.store, "XAG_USD", "H4", H4, [(8, 10, 5, 9), (9, 13, 6, 11), (11, 11, 4, 5)])   # confirms both
        put(self.store, "XCU_USD", "H4", H4, [(8, 10, 5, 9), (9, 9.5, 6, 9), (9, 9.5, 3, 5)])   # no higher high
        put(self.store, "XAU_EUR", "H4", H4, [(8, 10, 5, 9), (9, 11, 6, 10), (10, 10, 6.5, 7)])  # no lower low
        # H1 chart bars inside H4 candle 1: the high (12) is made by its 3rd hour.
        put(self.store, "XAU_USD", "H1", H1, [(8, 9, 6, 8)] * 4 + [(9, 10, 8, 9), (9, 11, 8, 10), (10, 12, 9, 11),
                                                                    (11, 11.5, 10, 11)] + [(11, 11, 4, 5)] * 4)

    def tearDown(self) -> None:
        self.store.close()
        self.tmp.cleanup()

    def test_all_partners(self) -> None:
        out = compute_sd(self.store, req("H1", T0 + 3 * H4, ("XAG_USD", "XCU_USD", "XAU_EUR")))
        self.assertEqual([(o.side, o.price, o.time_start, o.tooltip) for o in out], [
            ("bear", 12, T0 + H4, "4H SD — Copper"),
            ("bull", 4, T0 + 2 * H4, "4H SD — XAUEUR"),
        ])
        bear = out[0]
        self.assertEqual(bear.partners, ("XCU_USD",))
        self.assertEqual(bear.created_at, T0 + 2 * H4)              # known when the H4 candle closes
        self.assertEqual(bear.anchor_time, T0 + H4 + 2 * H1)        # the H1 bar that made the 12

    def test_partner_toggle(self) -> None:
        out = compute_sd(self.store, req("H1", T0 + 3 * H4, ("XAG_USD", "XAU_EUR")))
        self.assertEqual([(o.side, o.tooltip) for o in out], [("bull", "4H SD — XAUEUR")])

    def test_partner_without_data_draws_nothing(self) -> None:
        put(self.store, "XAG_USD", "H4", H4, [])
        self.store.set_coverage("XAG_USD", "H4", "M", T0, T0)
        self.assertEqual(compute_sd(self.store, req("H1", T0 + 3 * H4, ("XAG_USD",))), [])


class SmtFillTests(unittest.TestCase):
    """Bullish FVG on b0..b2 (b2.low 11 > b0.high 10), seen on b3 ([1]=b2, [3]=b0).
    b4: gold trades into the gap (low 10.5 < top 11), silver does not -> divergence, box shown.
    b5: silver trades in too -> flags agree -> box hidden.
    b6: gold closes below the bottom (9.5 < 10) -> gap deleted."""

    gold = [(9, 10, 8, 9), (9, 12, 9, 11), (11, 14, 11, 13), (13, 15, 12, 14),
            (14, 13, 10.5, 11.5), (11.5, 12, 10.8, 11), (11, 11, 9, 9.5), (9.5, 10, 9, 9.5)]
    silver = [(9, 10, 8, 9), (9, 12, 9, 11), (11, 14, 11, 13), (13, 15, 12, 14),
              (14, 13, 12, 12.5), (12.5, 13, 10.6, 11), (11, 11, 9.5, 10), (10, 10.5, 9.5, 10)]

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.tmp.name) / "t.db")
        put(self.store, "XAU_USD", "H1", H1, self.gold)
        put(self.store, "XAG_USD", "H1", H1, self.silver)

    def tearDown(self) -> None:
        self.store.close()
        self.tmp.cleanup()

    def test_box_appears_then_hides(self) -> None:
        out = compute_smt_fill(self.store, req("H1", T0 + 8 * H1, ("XAG_USD",)))
        self.assertEqual(len(out), 1)
        box = out[0]
        self.assertEqual((box.side, box.time_start, box.price_top, box.price_bottom), ("bull", T0, 11, 10))
        self.assertEqual(box.text, "SMT-F 60: Silver")              # Pine: timeframe.period of a 1H chart
        self.assertEqual(box.created_at, T0 + 5 * H1)               # close of b4
        self.assertEqual(box.removed_at, T0 + 6 * H1)               # close of b5
        self.assertEqual(box.time_end, T0 + 4 * H1 + 10 * H1)       # last touch (b4) + 10 bars
        self.assertEqual(box.partners, ("XAG_USD",))

    def test_no_partner_gap_needs_the_setting(self) -> None:
        flat = [(9, 10, 8, 9), (9, 10, 8, 9), (9, 10, 8, 9), (9, 10, 8, 9)] + self.silver[4:]
        put(self.store, "XAG_USD", "H1", H1, flat)
        self.assertEqual(compute_smt_fill(self.store, req("H1", T0 + 8 * H1, ("XAG_USD",))), [])
        out = compute_smt_fill(self.store, req("H1", T0 + 8 * H1, ("XAG_USD",), smtf_no_fvg_as_div=True))
        self.assertEqual(out[0].text, "SMT-F 60: Silver (FVG yox)")
        self.assertEqual(out[0].created_at, T0 + 5 * H1)            # first touch (b4) -> noFvg divergence

    def test_hidden_below_15m(self) -> None:
        put(self.store, "XAU_USD", "M5", 300, self.gold)
        self.assertEqual(compute_smt_fill(self.store, req("M5", T0 + 8 * 300, ("XAG_USD",))), [])


if __name__ == "__main__":
    unittest.main()
