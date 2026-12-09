"""Compare a TradingView export (ZEN-indicator EXPORT copy) with the Python port.

    py -3 -m parity.compare --csv "OANDA_XAUUSD, 15.csv" --instrument XAU_USD --tf M15
    py -3 -m parity.compare --csv tv.csv --instrument NAS100_USD --tf H1 --sd-tf H4 --ssmt-mode 90m

1. Data: every CSV bar against the stored bar of the same time (matched / differs / missing here),
   with the mean close difference TradingView minus ours: about -spread/2 means TradingView shows
   BID prices and we store MID.
2. Indicator events, per module: matched, missing (TradingView has it, we do not), extra (we have
   it, TradingView does not), price-off (same event, different level), mask-off (same event,
   different partners). Only the last `calc_bars_count` (2000) bars of the CSV are compared, the
   bars TradingView computed.

Use an export made with the market closed (weekend) or in Bar Replay, so the last bar is complete.
The settings passed here must be the ones on the TradingView chart (defaults = indicator defaults).
"""
import argparse
import json
import sys
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path

import indicators.modules  # noqa: F401  (registers the modules)
from indicators.registry import MODULES, IndicatorObject, IndicatorRequest
from indicators.sd import compute_sd_history
from market.config import REPORTS_DIR, db_path
from market.instruments import INSTRUMENTS, PARTNERS
from market.resample import NEW_YORK
from market.series import NoDataError, get_bars
from market.store import Store
from market.timeframes import TF_SECONDS, tf_seconds

from .tv_export import Event, Row, events, read_rows

CALC_BARS = 2000
MAX_LIST = 15


def fmt(t: int) -> str:
    return datetime.fromtimestamp(t, NEW_YORK).strftime("%Y-%m-%d %H:%M NY")


def mask_of(instrument: str, partners: tuple[str, ...]) -> int:
    order = [p.instrument for p in PARTNERS.get(instrument, ())]
    return sum(1 << order.index(p) for p in partners if p in order)


def our_events(objs: list[IndicatorObject], instrument: str, step: int) -> list[Event]:
    """Our objects -> the events the EXPORT copy writes (same keys)."""
    out: list[Event] = []
    for o in objs:
        side = o.side or ""
        bar = o.created_at - step   # the bar Pine drew it on (created_at is that bar's close)
        if o.module == "sd":
            out.append(Event("sd", side, o.time_start, o.price, mask=mask_of(instrument, o.partners)))
        elif o.module == "smt_fill" and o.type == "box":
            out.append(Event("smt_fill", side, bar, o.price_top, o.price_bottom, mask=mask_of(instrument, o.partners),
                             extra={"start": o.time_start}))
        elif o.module == "ssmt" and o.type == "marker" and "(canlı)" not in (o.tooltip or ""):
            pair = (o.tooltip or "").split(" SSMT")[0]
            quarter = int(pair[-1]) - 1 if pair[-1:].isdigit() else -1
            out.append(Event("ssmt", side, bar, o.price, mask=mask_of(instrument, o.partners),
                             extra={"quarter": quarter}))
        elif o.module == "smt_swing" and o.type == "marker":
            mirror = "partnyorun swing-inə görə" in (o.tooltip or "")
            mask = mask_of(instrument, o.partners) if o.partners else None
            out.append(Event("smt_swing_mirror" if mirror else "smt_swing", side, bar, o.price, mask=mask))
    return out


def _close(a: float | None, b: float | None, tol: float) -> bool:
    return a is not None and b is not None and abs(a - b) <= tol


def compare_events(tv: list[Event], ours: list[Event], tol: float) -> dict:
    by_key: dict[tuple, list[Event]] = defaultdict(list)
    for e in ours:
        by_key[(e.module, e.side, e.key_time)].append(e)
    result: dict[str, dict] = {}
    modules = sorted({e.module for e in tv} | {e.module for e in ours})
    for m in modules:
        r = {"tradingview": 0, "ours": 0, "matched": 0, "price_off": [], "mask_off": [], "missing": [], "extra": []}
        used: set[int] = set()
        for e in (x for x in tv if x.module == m):
            r["tradingview"] += 1
            cands = by_key.get((e.module, e.side, e.key_time), [])
            if not cands:
                r["missing"].append(_ev(e))
                continue
            best = cands[0]
            if m == "smt_fill":   # TradingView exports the first new box of the bar: find the same one
                best = next((c for c in cands if _close(c.price, e.price, tol) and _close(c.price2, e.price2, tol)),
                            cands[0])
            used.add(id(best))
            if not _close(best.price, e.price, tol) or (m == "smt_fill" and not _close(best.price2, e.price2, tol)):
                r["price_off"].append({"tradingview": _ev(e), "ours": _ev(best)})
            elif e.mask is not None and best.mask is not None and e.mask != best.mask:
                r["mask_off"].append({"tradingview": _ev(e), "ours": _ev(best)})
            else:
                r["matched"] += 1
        ours_m = [x for x in ours if x.module == m]
        r["ours"] = len(ours_m)
        tv_keys = {(x.side, x.key_time) for x in tv if x.module == m}
        r["extra"] = [_ev(x) for x in ours_m if id(x) not in used and (x.side, x.key_time) not in tv_keys]
        result[m] = r
    return result


def _ev(e: Event) -> dict:
    d = {"side": e.side, "time": fmt(e.key_time), "price": e.price}
    if e.price2 is not None:
        d["bottom"] = e.price2
    if e.mask is not None:
        d["mask"] = e.mask
    if e.extra:
        d.update({k: (fmt(int(v)) if k == "start" and v else v) for k, v in e.extra.items()})
    return d


def compare_bars(rows: list[Row], store: Store, instrument: str, tf: str, tol: float) -> dict:
    step = tf_seconds(tf)
    try:
        ours = {b.time: b for b in get_bars(store, instrument, tf, start=rows[0].time,
                                            end=rows[-1].time + step, limit=10 ** 7).bars}
    except NoDataError:
        ours = {}
    same = differ = missing = 0
    diffs: list[float] = []
    examples = []
    for r in rows:
        b = ours.get(r.time)
        if b is None:
            missing += 1
            continue
        d = [r.open - b.open, r.high - b.high, r.low - b.low, r.close - b.close]
        diffs.append(d[3])
        if all(abs(x) <= tol for x in d):
            same += 1
        else:
            differ += 1
            if len(examples) < 5:
                examples.append({"time": fmt(r.time), "tradingview": [r.open, r.high, r.low, r.close],
                                 "ours": [b.open, b.high, b.low, b.close]})
    mean = sum(diffs) / len(diffs) if diffs else None
    return {"rows": len(rows), "same": same, "differ": differ, "missing_here": missing,
            "mean_close_diff_tv_minus_ours": mean, "examples": examples}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--csv", type=Path, required=True)
    parser.add_argument("--instrument", required=True, choices=sorted(INSTRUMENTS))
    parser.add_argument("--tf", required=True, choices=list(TF_SECONDS))
    parser.add_argument("--partners", nargs="*", help="enabled partners (default: all of the instrument's)")
    parser.add_argument("--sd-tf", default="H4")
    parser.add_argument("--smtf-no-fvg-as-div", action="store_true")
    parser.add_argument("--ssmt-mode", default="90m", choices=["90m", "daily"])
    parser.add_argument("--ssmt-symmetric", action="store_true")
    parser.add_argument("--smt-symmetric", action="store_true")
    parser.add_argument("--price-tol", type=float, default=1e-6)
    parser.add_argument("--calc-bars", type=int, default=CALC_BARS)
    args = parser.parse_args(argv)
    if args.instrument not in PARTNERS:
        parser.error(f"{args.instrument} has no partner set")

    rows = read_rows(args.csv)
    if not rows:
        parser.error("the CSV has no bars")
    step = tf_seconds(args.tf)
    window = rows[-args.calc_bars:]
    start, end = window[0].time, window[-1].time + step
    partners = tuple(args.partners or [p.instrument for p in PARTNERS[args.instrument]])

    req = IndicatorRequest(args.instrument, args.tf, start, end, partners, {
        "sd_tf": args.sd_tf, "smtf_tf": "chart", "smtf_no_fvg_as_div": args.smtf_no_fvg_as_div,
        "ssmt_mode": args.ssmt_mode, "ssmt_session": "all", "ssmt_symmetric": args.ssmt_symmetric,
        "smt_symmetric": args.smt_symmetric,
    })
    with Store(db_path()) as store:
        data = compare_bars(rows, store, args.instrument, args.tf, args.price_tol)
        # SD: the history version (every HTF candle), which is what the TradingView export holds;
        # the chart's "sd" module only draws the last HTF candles and the last two chart bars.
        objs = compute_sd_history(store, req) + [
            o for name in ("smt_fill", "ssmt", "smt_swing") for o in MODULES[name](store, req)]

    in_window = lambda e: start <= e.key_time < end   # noqa: E731
    tv_ev = [e for e in events(window) if in_window(e) or e.module == "sd"]
    our_ev = [e for e in our_events(objs, args.instrument, step) if in_window(e)]
    sd_times = {e.key_time for e in tv_ev if e.module == "sd"}
    if sd_times:   # SD: compare the HTF candles TradingView evaluated
        lo, hi = min(sd_times), max(sd_times)
        our_ev = [e for e in our_ev if e.module != "sd" or lo <= e.key_time <= hi]
    result = compare_events(tv_ev, our_ev, args.price_tol)

    print(f"{args.instrument} {args.tf}: {len(rows)} CSV bars, compared window {fmt(start)} -> {fmt(window[-1].time)}")
    print(f"\nData: same {data['same']}, differ {data['differ']}, not stored here {data['missing_here']}"
          + (f", mean close TV-ours {data['mean_close_diff_tv_minus_ours']:+.5f}"
             if data["mean_close_diff_tv_minus_ours"] is not None else ""))
    print(f"\n{'module':<18} {'TV':>5} {'ours':>5} {'match':>6} {'missing':>8} {'extra':>6} {'price≠':>7} {'mask≠':>6}")
    for m, r in result.items():
        print(f"{m:<18} {r['tradingview']:>5} {r['ours']:>5} {r['matched']:>6} {len(r['missing']):>8} "
              f"{len(r['extra']):>6} {len(r['price_off']):>7} {len(r['mask_off']):>6}")
    for m, r in result.items():
        for kind in ("missing", "extra", "price_off", "mask_off"):
            for item in r[kind][:3]:
                print(f"  {m} {kind}: {item}")

    report = {"generated_utc": datetime.now(UTC).isoformat(timespec="seconds"), "csv": str(args.csv),
              "instrument": args.instrument, "tf": args.tf, "window": [fmt(start), fmt(window[-1].time)],
              "settings": vars(args) | {"csv": str(args.csv)}, "data": data,
              "events": {m: {k: (v[:MAX_LIST] if isinstance(v, list) else v) for k, v in r.items()}
                         for m, r in result.items()}}
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    path = REPORTS_DIR / f"parity-{args.instrument}-{args.tf}-{datetime.now(UTC).strftime('%Y%m%dT%H%M%SZ')}.json"
    path.write_text(json.dumps(report, indent=2, ensure_ascii=False, default=str), encoding="utf-8")
    print(f"\nReport: {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
