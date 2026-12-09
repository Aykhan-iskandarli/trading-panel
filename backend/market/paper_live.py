"""The live paper account's engine: once a second it runs new M1 bars and the newest ticks through
the account's orders and positions, so limit / stop orders, TPs and SLs fill without the browser."""
import logging
import threading
import time
from collections.abc import Callable
from pathlib import Path

from .bars import Bar
from .config import db_path
from .oanda import Tick
from .paper import LOCK, Account, PaperStore, advance, on_bar
from .store import Store

log = logging.getLogger(__name__)

FRESH_TICK = 120      # seconds: an older tick means the market is closed (no market orders)


def bar_reader(store: Store) -> Callable[[str, int, int], list[Bar]]:
    return lambda instrument, start, end: store.read(instrument, "M1", "M", start=start, end=end)


def last_close(store: Store, instrument: str, before: float) -> float | None:
    bars = store.read(instrument, "M1", "M", end=int(before), limit=1)
    return bars[-1].close if bars else None


def live_price(last_tick: Tick | None, now: float) -> float | None:
    """The price a market order fills at: the newest tick, if it is recent."""
    return last_tick.mid if last_tick and now - last_tick.time <= FRESH_TICK else None


class PaperEngine:
    def __init__(self, last_tick: Callable[[str], Tick | None], path: Path | None = None,
                 interval: float = 1.0) -> None:
        self._last_tick = last_tick
        self._path = path
        self._interval = interval
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._seen: dict[tuple[str, str], float] = {}   # (owner, instrument) -> last tick applied

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="paper-engine", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()

    def _run(self) -> None:
        while not self._stop.wait(self._interval):
            try:
                self.tick()
            except Exception:   # noqa: BLE001 - keep the engine alive, the next second tries again
                log.exception("paper engine")

    def tick(self, now: float | None = None) -> bool:
        now = time.time() if now is None else now
        path = self._path or db_path()
        with LOCK:
            papers = PaperStore(path)
            store = Store(path)
            try:
                changed_any = False
                for owner in papers.owners("live"):
                    acc = papers.load("live", owner)
                    if not acc.active_instruments():
                        continue
                    if self.run(acc, now, store, owner):
                        papers.save(acc, owner)
                        changed_any = True
                return changed_any
            finally:
                store.close()
                papers.close()

    def run(self, acc: Account, now: float, store: Store, owner: str = "") -> bool:
        changed = advance(acc, now, bar_reader(store))
        for instrument in sorted(acc.active_instruments()):
            tick = self._last_tick(instrument)
            if tick is None or tick.time <= self._seen.get((owner, instrument), 0) or now - tick.time > FRESH_TICK:
                continue
            self._seen[(owner, instrument)] = tick.time
            changed |= on_bar(acc, instrument, tick.time, tick.time, tick.mid, tick.mid, tick.mid, tick.mid)
        acc.clock = now
        return changed
