"""Sync OANDA candles into the local store, fetching only what is missing.

    python -m market.sync                                  # all v1 instruments, default timeframes, 1825 days
    python -m market.sync --instruments XAU_USD --tfs H1 --days 5

Each page is written as soon as it arrives, so an interrupted sync loses nothing; running it
again continues from the stored coverage. Ends with a report (also saved as JSON under
backend/data/reports/).
"""
import argparse
import json
import sys
import threading
import time
from collections.abc import Callable
from datetime import UTC, datetime

from .bars import Bar
from .config import REPORTS_DIR
from .instruments import INSTRUMENTS, SYNC_INSTRUMENTS, source_of
from .oanda import OandaClient
from .resample import NEW_YORK
from .source import MarketClient
from .store import Store
from .timeframes import OANDA_GRANULARITIES, tf_seconds

DEFAULT_TFS: tuple[str, ...] = ("M1", "M5", "M15", "H1", "H4", "D", "W")
MAX_DAYS = 1825  # the user's limit: 5 years of history (raised from 2 years on 2026-12-04)
DAY = 86400

# A single writer per process: a Data-page sync job and the minute auto sync touch the same
# series and coverage rows.
SYNC_LOCK = threading.Lock()


def fmt_ny(t: int) -> str:
    return datetime.fromtimestamp(t, NEW_YORK).strftime("%Y-%m-%d %H:%M NY")


def sync_series(client: MarketClient | OandaClient, store: Store, instrument: str, tf: str, price: str,
                want_start: int, now: int, log: Callable[[str], None],
                progress: Callable[[int, int], None] | None = None) -> int:
    """Make the store cover [want_start, now) for one series. Returns bars written.

    `progress(written, last_bar_time)` runs after every stored page; it may raise to stop the sync
    (everything stored so far is kept and the coverage stays consistent).
    """
    step = tf_seconds(tf)
    written = 0

    def fetch(start: int, end: int, on_page: Callable[[Bar], None] | None = None) -> None:
        nonlocal written
        for page in client.candles(instrument, tf, start, end, price):
            written += store.upsert(instrument, tf, price, page)
            log(f"  {instrument:<11} {tf:<3} +{len(page):>5}  up to {fmt_ny(page[-1].time)}")
            if on_page:
                on_page(page[-1])
            if progress:
                progress(written, page[-1].time)

    cov = store.coverage(instrument, tf, price)
    if cov is None:
        # Contiguous from want_start, so coverage can grow page by page.
        store.set_coverage(instrument, tf, price, want_start, want_start)
        fetch(want_start, now,
              lambda last: store.set_coverage(instrument, tf, price, want_start, last.time + step))
        return written

    start, end = cov
    if want_start < start:
        fetch(want_start, start)
        start = want_start
        store.set_coverage(instrument, tf, price, start, end)
    fetch(end, now, lambda last: store.set_coverage(instrument, tf, price, start, last.time + step))
    return written


def _is_expected_closure(gap_start: int, gap_end: int) -> bool:
    """Weekend (Friday afternoon -> Sunday) or the daily 17:00 New York break."""
    a = datetime.fromtimestamp(gap_start, NEW_YORK)
    b = datetime.fromtimestamp(gap_end, NEW_YORK)
    if a.weekday() == 4 and a.hour >= 15 and b.weekday() == 6:
        return True
    return gap_end - gap_start <= 90 * 60 and a.hour in (16, 17) and b.hour in (17, 18)


def find_gaps(times: list[int], tf: str, always_open: bool = False) -> list[dict]:
    """Holes in an intraday series that are not a normal market closure, largest first.
    Crypto (`always_open`) has no closures: every hole counts."""
    step = tf_seconds(tf)
    if step >= DAY:
        return []
    gaps = []
    for prev, cur in zip(times, times[1:]):
        gap_start, gap_end = prev + step, cur
        if gap_end - gap_start > step and (always_open or not _is_expected_closure(gap_start, gap_end)):
            gaps.append({"from": fmt_ny(gap_start), "to": fmt_ny(gap_end),
                         "minutes": (gap_end - gap_start) // 60})
    gaps.sort(key=lambda g: g["minutes"], reverse=True)
    return gaps


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--instruments", nargs="+", default=list(SYNC_INSTRUMENTS))
    parser.add_argument("--tfs", nargs="+", default=list(DEFAULT_TFS))
    parser.add_argument("--days", type=int, default=MAX_DAYS)
    parser.add_argument("--price", default="M", choices=("M", "B", "A"))
    args = parser.parse_args(argv)

    for i in args.instruments:
        if i not in INSTRUMENTS:
            parser.error(f"unknown instrument {i}")
    for tf in args.tfs:
        if tf not in OANDA_GRANULARITIES:
            parser.error(f"OANDA has no granularity {tf} (M3 etc. are resampled, not synced)")
    if not 1 <= args.days <= MAX_DAYS:
        parser.error(f"--days must be 1..{MAX_DAYS}")

    now = int(time.time())
    want_start = now - args.days * DAY
    started = time.monotonic()
    errors: list[str] = []

    def log(msg: str) -> None:
        print(msg, flush=True)

    with MarketClient() as client, Store() as store:
        for instrument in args.instruments:
            for tf in args.tfs:
                log(f"[{instrument} {tf}] syncing from {fmt_ny(want_start)}")
                try:
                    n = sync_series(client, store, instrument, tf, args.price, want_start, now, log)
                    log(f"[{instrument} {tf}] done, {n} bars written")
                except Exception as exc:  # keep going with the other series; report at the end
                    errors.append(f"{instrument} {tf}: {exc}")
                    log(f"[{instrument} {tf}] FAILED: {exc}")

        report = {"generated_utc": datetime.now(UTC).isoformat(timespec="seconds"),
                  "days": args.days, "price": args.price, "errors": errors, "series": []}
        log("\n=== Report ===")
        log(f"{'instrument':<11} {'tf':<3} {'bars':>8}  {'first':<20} {'last':<20} odd gaps")
        for s in store.series():
            if s.instrument not in args.instruments or s.tf not in args.tfs or s.price != args.price:
                continue
            gaps = find_gaps(list(store.times(s.instrument, s.tf, s.price)), s.tf, source_of(s.instrument) == "binance")
            report["series"].append({
                "instrument": s.instrument, "tf": s.tf, "bars": s.count,
                "first": fmt_ny(s.first) if s.first else None, "last": fmt_ny(s.last) if s.last else None,
                "odd_gaps": len(gaps), "largest_gaps": gaps[:5]})
            log(f"{s.instrument:<11} {s.tf:<3} {s.count:>8}  {fmt_ny(s.first or 0):<20} "
                f"{fmt_ny(s.last or 0):<20} {len(gaps)}")
            for g in gaps[:3]:
                log(f"      gap {g['from']} -> {g['to']} ({g['minutes']} min)")

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    path = REPORTS_DIR / f"sync-{datetime.now(UTC).strftime('%Y%m%dT%H%M%SZ')}.json"
    path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    log(f"\nTook {time.monotonic() - started:.0f}s. Report: {path}")
    if errors:
        log("Errors:\n  " + "\n  ".join(errors))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
