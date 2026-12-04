"""Compare timeframes resampled from M1 with OANDA's own candles of the same timeframe.

    python -m market.validate                          # all v1 instruments, M5 M15 H1 H4 D W
    python -m market.validate --instruments NAS100_USD --tfs H4 --anchor-hour 17

Only buckets fully inside the stored M1 range are compared. Reports, per series: matched,
missing (OANDA has it, resample does not), extra (the other way), OHLC mismatches and volume
mismatches, with examples. Saved as JSON under backend/data/reports/.
"""
import argparse
import json
import sys
from datetime import UTC, datetime

from .bars import Bar
from .config import REPORTS_DIR
from .instruments import INSTRUMENTS, SYNC_INSTRUMENTS
from .resample import DEFAULT_ANCHOR_HOUR, bucket_start, resample
from .store import Store
from .sync import fmt_ny

DEFAULT_TFS: tuple[str, ...] = ("M5", "M15", "H1", "H4", "D", "W")
PRICE_TOLERANCE = 1e-6
MAX_EXAMPLES = 5


def _ohlc_equal(a: Bar, b: Bar) -> bool:
    return all(abs(x - y) <= PRICE_TOLERANCE for x, y in
               ((a.open, b.open), (a.high, b.high), (a.low, b.low), (a.close, b.close)))


def _bar_json(bar: Bar) -> dict:
    return {"time": fmt_ny(bar.time), "o": bar.open, "h": bar.high, "l": bar.low, "c": bar.close, "v": bar.volume}


def compare(native: list[Bar], base: list[Bar], tf: str, anchor_hour: int) -> dict:
    if not native or not base:
        return {"skipped": "no native or no base data"}
    lo, hi = base[0].time, base[-1].time
    last_bucket = bucket_start(hi, tf, anchor_hour)  # may be partial: excluded

    def inside(t: int) -> bool:
        return t >= lo and t < last_bucket

    built = {b.time: b for b in resample(base, tf, anchor_hour) if inside(b.time)}
    own = {b.time: b for b in native if inside(b.time)}

    missing = sorted(set(own) - set(built))
    extra = sorted(set(built) - set(own))
    ohlc_bad, volume_bad, matched = [], [], 0
    for t in sorted(set(own) & set(built)):
        a, b = own[t], built[t]
        if not _ohlc_equal(a, b):
            ohlc_bad.append({"oanda": _bar_json(a), "resampled": _bar_json(b)})
        elif a.volume != b.volume:
            volume_bad.append({"oanda": _bar_json(a), "resampled": _bar_json(b)})
        else:
            matched += 1
    return {
        "range": [fmt_ny(lo), fmt_ny(last_bucket)],
        "compared": len(set(own) | set(built)),
        "matched": matched,
        "missing": len(missing), "missing_examples": [fmt_ny(t) for t in missing[:MAX_EXAMPLES]],
        "extra": len(extra), "extra_examples": [_bar_json(built[t]) for t in extra[:MAX_EXAMPLES]],
        "ohlc_mismatch": len(ohlc_bad), "ohlc_examples": ohlc_bad[:MAX_EXAMPLES],
        "volume_mismatch": len(volume_bad), "volume_examples": volume_bad[:MAX_EXAMPLES],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--instruments", nargs="+", default=list(SYNC_INSTRUMENTS))
    parser.add_argument("--tfs", nargs="+", default=list(DEFAULT_TFS))
    parser.add_argument("--base", default="M1")
    parser.add_argument("--price", default="M", choices=("M", "B", "A"))
    parser.add_argument("--anchor-hour", type=int, default=DEFAULT_ANCHOR_HOUR)
    args = parser.parse_args(argv)
    for i in args.instruments:
        if i not in INSTRUMENTS:
            parser.error(f"unknown instrument {i}")

    report: dict = {"generated_utc": datetime.now(UTC).isoformat(timespec="seconds"),
                    "base": args.base, "anchor_hour": args.anchor_hour, "results": []}
    print(f"{'instrument':<11} {'tf':<3} {'compared':>8} {'matched':>8} {'missing':>8} {'extra':>6} "
          f"{'ohlc':>6} {'volume':>7}")
    with Store() as store:
        for instrument in args.instruments:
            base = store.read(instrument, args.base, args.price)
            for tf in args.tfs:
                r = compare(store.read(instrument, tf, args.price), base, tf, args.anchor_hour)
                report["results"].append({"instrument": instrument, "tf": tf, **r})
                if "skipped" in r:
                    print(f"{instrument:<11} {tf:<3} skipped: {r['skipped']}")
                    continue
                print(f"{instrument:<11} {tf:<3} {r['compared']:>8} {r['matched']:>8} {r['missing']:>8} "
                      f"{r['extra']:>6} {r['ohlc_mismatch']:>6} {r['volume_mismatch']:>7}")

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    path = REPORTS_DIR / f"validate-{datetime.now(UTC).strftime('%Y%m%dT%H%M%SZ')}.json"
    path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nReport (with examples): {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
