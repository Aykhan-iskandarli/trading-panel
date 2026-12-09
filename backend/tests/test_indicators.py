"""SD and SMT-F against hand-built bars whose Pine result is worked out by hand in the comments.

Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import tempfile
import unittest
from datetime import UTC, datetime
from pathlib import Path

from indicators.registry import IndicatorRequest
from indicators.sd import compute_sd as compute_sd_chart
from indicators.sd import compute_sd_history as compute_sd
from indicators.smt_fill import compute_smt_fill
from market.bars import Bar
from market.store import Store

M1, H1, H4 = 60, 3600, 14400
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


class SdChartTests(unittest.TestCase):
    """The chart's SD: the last 4 HTF candles right of the chart (Pine HTF overlay) + the last 2 bars."""

    GOLD = [(8, 10, 5, 9), (9, 12, 6, 11), (11, 11, 4, 5), (5, 7, 4.5, 6), (6, 13, 5, 12)]

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.tmp.name) / "t.db")
        g = self.GOLD
        put(self.store, "XAU_USD", "H4", H4, g)
        put(self.store, "XAG_USD", "H4", H4, g)                                     # confirms everything
        put(self.store, "XCU_USD", "H4", H4, [g[0], (9, 9.5, 6, 9)] + g[2:])        # candle 1: no higher high
        put(self.store, "XAU_EUR", "H4", H4, g[:2] + [(11, 11, 6.5, 7)] + g[3:])    # candle 2: no lower low
        self.partners = ("XAG_USD", "XCU_USD", "XAU_EUR")

    def tearDown(self) -> None:
        self.store.close()
        self.tmp.cleanup()

    def of(self, out, kind):
        return [o for o in out if o.type == kind]

    def test_overlay_last_four_candles(self) -> None:
        out = compute_sd_chart(self.store, req("M15", T0 + 5 * H4, self.partners))
        candles = self.of(out, "candle")
        self.assertEqual([(c.slot, c.time_start, c.price_top) for c in candles],
                         [(25 + 4 * k, T0 + (k + 1) * H4, self.GOLD[k + 1][1]) for k in range(4)])
        self.assertEqual([(m.side, m.slot, m.tooltip) for m in self.of(out, "marker")], [
            ("bear", 25, "4H SD — Copper"),
            ("bull", 29, "4H SD — XAUEUR"),
        ])
        [tag] = self.of(out, "label")
        self.assertEqual((tag.text, tag.price, tag.slot), ("4H", 13, 25 + 12 + 4))   # above the group high
        [tp] = self.of(out, "line")                                                   # 4H: 0.5 of candle k=2
        self.assertEqual((tp.price, tp.slot, tp.slot_end), (5.75, 34, 42))

    def test_forming_candle_from_m1(self) -> None:
        start = T0 + 5 * H4
        for inst, high in (("XAU_USD", 14), ("XAG_USD", 15), ("XCU_USD", 12.5), ("XAU_EUR", 14.5)):
            bars = [Bar(start, 12, high, 11, 13, 1), Bar(start + M1, 13, 13, 12.5, 13.2, 1)]
            self.store.upsert(inst, "M1", "M", bars)
            self.store.set_coverage(inst, "M1", "M", T0, start + 2 * M1)
        out = compute_sd_chart(self.store, req("M15", start + 2 * M1, self.partners))
        last = self.of(out, "candle")[-1]
        self.assertEqual((last.time_start, last.price, last.price_top, last.price_bottom, last.price_end),
                         (start, 12, 14, 11, 13.2))
        self.assertIn(("bear", 37, "4H SD — Copper"), [(m.side, m.slot, m.tooltip) for m in self.of(out, "marker")])

    def test_current_chart_sd_last_two_bars_only(self) -> None:
        # Chart H4 (1H and above): "Cari qrafik SD" on bars 3 and 4 only; bar 1's divergence is history.
        out = compute_sd_chart(self.store, req("H4", T0 + 5 * H4, self.partners))
        current = [o for o in out if o.anchor_time is not None]
        self.assertEqual(current, [])   # bars 3 and 4: every partner confirms
        put(self.store, "XAG_USD", "H4", H4, self.GOLD[:4] + [(6, 6.9, 5, 6.5)])    # bar 4: Silver no higher high
        out = compute_sd_chart(self.store, req("H4", T0 + 5 * H4, self.partners))
        self.assertEqual([(o.side, o.anchor_time, o.tooltip) for o in out if o.anchor_time is not None],
                         [("bear", T0 + 4 * H4, "Cari qrafik SD — Silver")])

    def test_no_current_chart_sd_below_1h(self) -> None:
        out = compute_sd_chart(self.store, req("M15", T0 + 5 * H4, self.partners))
        self.assertEqual([o for o in out if o.anchor_time is not None], [])

    def test_extra_overlays_to_the_right(self) -> None:
        # Pine offset1h = startOffset + numCandles*spacing + spacing*3; #3 one more step right.
        out = compute_sd_chart(self.store, req("M15", T0 + 5 * H4, self.partners, sd_extra1_on=True,
                                               sd_extra1_tf="H4", sd_extra2_on=True, sd_extra2_tf="H4"))
        slots = sorted({c.slot for c in self.of(out, "candle")})
        self.assertEqual(slots, [25, 29, 33, 37, 53, 57, 61, 65, 81, 85, 89, 93])
        self.assertEqual(len(self.of(out, "label")), 3)

    def test_overlay_inputs(self) -> None:
        out = compute_sd_chart(self.store, req("H4", T0 + 5 * H4, self.partners, sd_num_candles=3,
                                               sd_start_offset=10, sd_spacing=5, sd_tp_line=False,
                                               sd_show_cur=False))
        self.assertEqual([c.slot for c in self.of(out, "candle")], [10, 15, 20])
        self.assertEqual(self.of(out, "line"), [])
        self.assertEqual([o for o in out if o.anchor_time is not None], [])

    def test_extra_below_chart_tf_keeps_its_tf(self) -> None:
        # Pine f_safeRes15: a 4H chart still asks 15m (ratio 16); no 15m data here, so no second group.
        out = compute_sd_chart(self.store, req("H4", T0 + 5 * H4, self.partners, sd_extra1_on=True, sd_extra1_tf="M15"))
        self.assertEqual([t.text for t in self.of(out, "label")], ["4H"])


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


class SmtFillFormingBarTests(unittest.TestCase):
    """TradingView shows an SMT-F box as soon as the LIVE candle trades into a gap (realtime bar)."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = Store(Path(self.tmp.name) / "t.db")
        rows = [(10, 11, 9, 10.5), (10.5, 15, 10.5, 14.5), (14.5, 16, 13, 15.5)]   # bullish gap 11..13
        put(self.store, "XAU_USD", "H1", H1, rows)
        put(self.store, "XCU_USD", "H1", H1, rows)
        self.live = T0 + 3 * H1      # the 4th hour is still forming: only M1 bars exist for it
        for inst, low in (("XAU_USD", 12.5), ("XCU_USD", 13.5)):   # gold trades into the gap, copper not
            self.store.upsert(inst, "M1", "M", [Bar(self.live, 15.5, 15.6, low, 14, 1)])
            self.store.set_coverage(inst, "M1", "M", T0, self.live + M1)

    def tearDown(self) -> None:
        self.store.close()
        self.tmp.cleanup()

    def test_box_from_the_forming_bar(self) -> None:
        end = self.live + H1
        [box] = compute_smt_fill(self.store, req("H1", end, ("XCU_USD",)))
        self.assertEqual((box.side, box.time_start, box.price_top, box.price_bottom, box.text),
                         ("bull", T0, 13, 11, "SMT-F 60: Copper"))
        self.assertEqual((box.created_at, box.removed_at), (end, None))

    def test_no_box_from_closed_bars_alone(self) -> None:
        self.assertEqual(compute_smt_fill(self.store, req("H1", self.live, ("XCU_USD",))), [])



class SettingsParamTests(unittest.TestCase):
    def test_valid_and_invalid(self) -> None:
        from fastapi import HTTPException
        from api.routes import _settings
        self.assertEqual(_settings('{"sd_num_candles": 5, "sd_extra1_on": true, "smt_tol_pct": 0.5}'),
                         {"sd_num_candles": 5, "sd_extra1_on": True, "smt_tol_pct": 0.5})
        self.assertEqual(_settings(None), {})
        for bad in ('{"nope": 1}', '{"sd_num_candles": 50}', '{"sd_num_candles": 2.5}', '{"sd_extra1_on": 1}',
                    '{"sd_extra1_tf": "H7"}', '[1]', 'x'):
            with self.assertRaises(HTTPException, msg=bad):
                _settings(bad)
