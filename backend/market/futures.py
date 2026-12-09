"""Download CME micro futures history from Databento (costs credits: the price is shown first).

    py -3 -m market.futures                       # cost of 365 days of MGC1, SIL1, MHG1 (M1 + H1)
    py -3 -m market.futures --days 365 --yes      # download it
    py -3 -m market.futures --instruments MGC1 --days 30 --yes

Only what is missing is fetched (like market.sync), so running it again later adds the new days.
H4, D and W are built from H1 on the CME calendar (18:00 New York), M3..M30 from M1.
"""
import argparse
import sys
import time

from .databento import DatabentoClient, DatabentoError
from .instruments import FUTURES_INSTRUMENTS, INSTRUMENTS
from .store import Store
from .sync import DAY, SYNC_LOCK, fmt_ny, sync_series

TFS: tuple[str, ...] = ("M1", "H1")
MAX_DAYS = 1825


def missing(store: Store, instrument: str, tf: str, want_start: int, end: int) -> list[tuple[int, int]]:
    """The ranges sync_series would fetch: before the stored coverage and after it."""
    cov = store.coverage(instrument, tf, "M")
    if cov is None:
        return [(want_start, end)]
    start, stop = cov
    return [(a, b) for a, b in ((want_start, start), (stop, end)) if b > a]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--instruments", nargs="+", default=list(FUTURES_INSTRUMENTS))
    parser.add_argument("--days", type=int, default=365)
    parser.add_argument("--yes", action="store_true", help="download (without it only the cost is shown)")
    args = parser.parse_args(argv)
    for i in args.instruments:
        if i not in INSTRUMENTS or INSTRUMENTS[i].source != "databento":
            parser.error(f"{i} is not a Databento instrument ({', '.join(FUTURES_INSTRUMENTS)})")
    if not 1 <= args.days <= MAX_DAYS:
        parser.error(f"--days must be 1..{MAX_DAYS}")

    now = int(time.time())
    want_start = now - args.days * DAY
    try:
        with DatabentoClient() as client, Store() as store:
            end = client.available_end()
            total = 0.0
            for instrument in args.instruments:
                for tf in TFS:
                    for a, b in missing(store, instrument, tf, want_start, end):
                        usd = client.cost(instrument, tf, a, b)
                        total += usd
                        print(f"{instrument:<5} {tf}  {fmt_ny(a)} -> {fmt_ny(b)}  ${usd:.4f}")
            print(f"Total: ${total:.4f} (from the account's credits)")
            if not args.yes:
                print("Nothing downloaded. Run again with --yes to download.")
                return 0
            with SYNC_LOCK:
                for instrument in args.instruments:
                    for tf in TFS:
                        n = sync_series(client, store, instrument, tf, "M", want_start, end, print)  # type: ignore[arg-type]
                        print(f"[{instrument} {tf}] {n} bars written")
    except DatabentoError as exc:
        print(f"Databento: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
