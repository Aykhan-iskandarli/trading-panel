"""The parity tools: export-copy generator, TradingView CSV reader, event comparison.

Run from backend/:  py -3 -m unittest discover -s tests -v
"""
import tempfile
import unittest
from datetime import UTC, datetime
from pathlib import Path

from parity.compare import compare_events, mask_of, our_events
from parity.make_export_pine import DEFAULT_SRC, EDITS, build
from parity.tv_export import Event, events, read_rows
from indicators.registry import IndicatorObject

T0 = int(datetime(2026, 7, 13, 22, tzinfo=UTC).timestamp())
M15 = 900


class MakeExportTests(unittest.TestCase):
    @unittest.skipUnless(DEFAULT_SRC.exists(), "the Pine source is local only")
    def test_every_edit_applies_once_and_plots_are_added(self) -> None:
        src = DEFAULT_SRC.read_text(encoding="utf-8")
        out = build(src)
        self.assertTrue(out.startswith("//@version=5\n"))
        self.assertIn('indicator("ZEN-indicator EXPORT",', out)
        self.assertEqual(out.count('display=display.data_window'), 25)
        self.assertEqual(len(EDITS), 21)
        self.assertNotIn('indicator("ZEN-indicator EXPORT",', src)   # the original is untouched

    def test_changed_indicator_stops_the_build(self) -> None:
        with self.assertRaises(SystemExit):
            build("//@version=5\nindicator(\"something else\")\n")


class CsvTests(unittest.TestCase):
    def write(self, text: str) -> Path:
        tmp = tempfile.NamedTemporaryFile("w", suffix=".csv", delete=False, encoding="utf-8")
        tmp.write(text)
        tmp.close()
        self.addCleanup(lambda: Path(tmp.name).unlink())
        return Path(tmp.name)

    def test_unix_and_prefixed_columns(self) -> None:
        path = self.write(
            "time,open,high,low,close,ZEN-indicator EXPORT: EX SD bear,EX SD bear mask,EX SD candle time,"
            "EX SSMT bull,EX SSMT bull mask,EX SSMT quarter\n"
            f"{T0},1,2,0.5,1.5,NaN,NaN,NaN,,,\n"
            f"{T0 + M15},1,2,0.5,1.5,2.5,2,{T0 - 14400},0.4,1,1\n")
        rows = read_rows(path)
        self.assertEqual(len(rows), 2)
        ev = events(rows)
        self.assertIn(Event("sd", "bear", T0 - 14400, 2.5, mask=2), ev)
        self.assertEqual([e.module for e in ev], ["sd", "ssmt"])
        self.assertEqual(ev[1].extra["quarter"], 1)

    def test_iso_times(self) -> None:
        path = self.write("time,open,high,low,close,EX SMT bear\n2026-07-13T18:00:00-04:00,1,2,0.5,1.5,2\n")
        self.assertEqual(read_rows(path)[0].time, T0)

    def test_no_export_columns(self) -> None:
        path = self.write("time,open,high,low,close\n1,1,1,1,1\n")
        with self.assertRaises(ValueError):
            read_rows(path)


class CompareTests(unittest.TestCase):
    def test_masks_follow_pine_order(self) -> None:
        self.assertEqual(mask_of("XAU_USD", ("XCU_USD",)), 2)
        self.assertEqual(mask_of("XAU_USD", ("XAG_USD", "XAU_EUR")), 5)

    def test_matched_missing_extra_price_off(self) -> None:
        objs = [
            IndicatorObject("ssmt", "marker", T0, T0 + 2 * M15, side="bear", price=10, partners=("XAG_USD",),
                            tooltip="Q1→Q2 SSMT — Silver"),
            IndicatorObject("ssmt", "marker", T0 + 5 * M15, T0 + 7 * M15, side="bull", price=4, partners=("XAG_USD",),
                            tooltip="Q2→Q3 SSMT — Silver"),
            IndicatorObject("sd", "marker", T0, T0 + 14400, side="bear", price=12, partners=("XCU_USD",)),
        ]
        ours = our_events(objs, "XAU_USD", M15)
        self.assertEqual(ours[0].key_time, T0 + M15)                 # bar drawn on = created_at - bar
        tv = [
            Event("ssmt", "bear", T0 + M15, 10, mask=1),             # same
            Event("ssmt", "bull", T0 + 6 * M15, 4.5, mask=1),        # same bar, other level
            Event("ssmt", "bear", T0 + 20 * M15, 11, mask=1),        # we do not have it
            Event("sd", "bear", T0, 12, mask=1),                     # other partner
        ]
        r = compare_events(tv, ours, 1e-6)
        self.assertEqual((r["ssmt"]["matched"], len(r["ssmt"]["price_off"]), len(r["ssmt"]["missing"])), (1, 1, 1))
        self.assertEqual(len(r["sd"]["mask_off"]), 1)
        self.assertEqual(r["ssmt"]["extra"], [])


if __name__ == "__main__":
    unittest.main()
