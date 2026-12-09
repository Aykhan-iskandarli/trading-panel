"""Second bars (1s 5s 10s 15s 30s 45s), as TradingView has them.

Where they come from:
- OANDA instruments: OANDA's S5 candles (its smallest granularity), fetched when a chart asks for
  a window that is not stored yet; 10s, 15s, 30s and 45s are folded from S5. OANDA keeps no 1s
  history, so S1 is recorded from the live price stream (SecondRecorder) while the panel runs,
  the way TradingView builds its own 1s bars from ticks.
- Binance (crypto): its 1s klines; 5s..45s are folded from them.
- Databento futures: none (seconds would be a paid download).

TradingView keeps second-based history for up to 180 days (Bar Replay, top plan). So do we:
anything older is deleted (SECONDS_KEEP_DAYS). Second bars live in their own file,
data/seconds.db, so the main history stays small and fast.
"""
import logging
import os
import shutil
import threading
import time
from collections.abc import Callable
from pathlib import Path

from .bars import Bar
from .config import DATA_DIR
from .instruments import SYNC_INSTRUMENTS, source_of
from .oanda import Tick
from .source import MarketClient
from .store import Store
from .sync import sync_series
from .timeframes import is_seconds, tf_seconds

log = logging.getLogger("market.seconds")

DAY = 86400
KEEP_DAYS = int(os.environ.get("SECONDS_KEEP_DAYS", "180"))   # TradingView's longest second history
MAX_PAGE = 2000             # bars per request
BINANCE_PAGE_SECONDS = 6000 # Binance gives 1000 1s klines a request: a page spans at most ~6 of them
MIN_FREE_BYTES = 1 << 30    # the recorder stops writing when the disk has less than 1 GB free
PRUNE_EVERY = 3600          # seconds between retention passes of one series
FORWARD_SLACK = 30          # a stored series this close to now is not topped up (the live stream has the rest)


class SecondsStore(Store):
    """The second-bar store (a Store over data/seconds.db)."""


def seconds_db() -> Path:
    """data/seconds.db, next to the main database (a test's temporary MARKET_DB_PATH included)."""
    override = os.environ.get("MARKET_SECONDS_DB_PATH")
    if override:
        return Path(override)
    main = os.environ.get("MARKET_DB_PATH")
    return (Path(main).parent if main else DATA_DIR) / "seconds.db"


def base_of(instrument: str, tf: str) -> str | None:
    """The stored series a second timeframe is built from, or None when there is none."""
    source = source_of(instrument)
    if source == "binance":
        return "S1"
    if source == "oanda":
        return "S1" if tf == "S1" else "S5"
    return None


def recorded(instrument: str, base: str) -> bool:
    """OANDA's S1 is recorded from the price stream: it can not be fetched."""
    return base == "S1" and source_of(instrument) == "oanda"


def floor_time(now: int | None = None) -> int:
    return (now or int(time.time())) - KEEP_DAYS * DAY


_locks: dict[tuple[str, str], threading.Lock] = {}
_locks_guard = threading.Lock()
_pruned: dict[tuple[str, str], float] = {}


def _lock(instrument: str, base: str) -> threading.Lock:
    with _locks_guard:
        return _locks.setdefault((instrument, base), threading.Lock())


def prune(store: Store, instrument: str, base: str, now: int | None = None, force: bool = False) -> int:
    """Delete bars older than the kept window (at most once an hour per series)."""
    key = (instrument, base)
    if not force and time.monotonic() - _pruned.get(key, -PRUNE_EVERY) < PRUNE_EVERY:
        return 0
    _pruned[key] = time.monotonic()
    floor = floor_time(now)
    cov = store.coverage(instrument, base, "M")
    if not cov or cov[0] >= floor:
        return 0
    n = store.delete_before(instrument, base, "M", floor)
    store.set_coverage(instrument, base, "M", floor, max(cov[1], floor))
    return n


def ensure(store: Store, instrument: str, base: str, want_start: int, now: int,
           client_factory: Callable[[], MarketClient] = MarketClient) -> int:
    """Fetch what the store lacks of [want_start, now) for a fetchable base series."""
    step = tf_seconds(base)

    def missing() -> bool:
        cov = store.coverage(instrument, base, "M")
        return cov is None or want_start < cov[0] or cov[1] + step + FORWARD_SLACK <= now

    if not missing():
        return 0
    with _lock(instrument, base):   # two charts asking at once fetch it once
        if not missing():
            return 0
        with client_factory() as client:
            return sync_series(client, store, instrument, base, "M", want_start, now, log=lambda _msg: None)


def get_bars(instrument: str, tf: str, price: str = "M", start: int | None = None, end: int | None = None,
             limit: int = 1000, client_factory: Callable[[], MarketClient] = MarketClient):
    """Second bars with open time in [start, end), at most `limit`; same contract as series.get_bars."""
    from .series import NoDataError, SeriesResult, get_bars as series_bars   # series imports this module

    base = base_of(instrument, tf)
    if base is None or price != "M":
        raise NoDataError(f"no second bars for {instrument}")
    now = int(time.time())
    floor = floor_time(now)
    step = tf_seconds(tf)
    limit = min(limit, MAX_PAGE)
    if base == "S1" and not recorded(instrument, base):
        # 1500 bars of 30s would be 45 Binance requests (~20 s): a smaller page, the chart asks
        # for the older ones while scrolling left (has_more)
        limit = min(limit, max(120, BINANCE_PAGE_SECONDS // step))

    with SecondsStore(seconds_db()) as store:
        prune(store, instrument, base, now)
        if recorded(instrument, base):
            return series_bars(store, instrument, tf, price, start=start, end=end, limit=limit)

        if start is not None:
            ensure(store, instrument, base, max(floor, start), now, client_factory)
            res = series_bars(store, instrument, tf, price, start=start, end=end, limit=limit)
        else:
            # Grow the window until it holds `limit` bars: markets close at night and on weekends.
            ref = min(end, now) if end is not None else now
            span = max(limit * step * 3 // 2, 600)
            res = None
            for _ in range(12):
                want = max(floor, ref - span)
                ensure(store, instrument, base, want, now, client_factory)
                try:
                    res = series_bars(store, instrument, tf, price, start=None, end=end, limit=limit)
                except NoDataError:
                    res = None
                if (res and len(res.bars) >= limit) or want <= floor:
                    break
                span *= 2
            if res is None:
                raise NoDataError(f"no second bars for {instrument} {tf}")
        # Older pages exist down to the kept window, fetched when the chart scrolls there.
        has_more = bool(res.bars) and res.bars[0].time - step >= floor
        return SeriesResult(res.source, res.bars, has_more)


def recent_bars(instrument: str, tf: str, since: int) -> list[Bar]:
    """Recorded S1 bars from `since` on (the live stream's start for OANDA's 1s)."""
    with SecondsStore(seconds_db()) as store:
        return store.read(instrument, tf, "M", start=since)


def servable(instrument: str) -> list[str]:
    """The second timeframes an instrument can show: S1 for OANDA only once some was recorded."""
    source = source_of(instrument)
    if source == "binance":
        return ["S1", "S5", "S10", "S15", "S30", "S45"]
    if source != "oanda":
        return []
    tfs = ["S5", "S10", "S15", "S30", "S45"]
    path = seconds_db()
    if path.exists():
        with SecondsStore(path) as store:
            cov = store.coverage(instrument, "S1", "M")
            if cov and cov[1] > cov[0]:
                tfs.insert(0, "S1")
    return tfs


class SecondRecorder:
    """Builds 1s bars of the OANDA instruments from the live price stream and stores them."""

    def __init__(self, hub, instruments: tuple[str, ...] = SYNC_INSTRUMENTS, interval: float = 2.0,
                 settle: float = 3.0) -> None:
        self._hub = hub
        self._instruments = [i for i in instruments if source_of(i) == "oanda"]
        self._interval = interval
        self._settle = settle   # a second is written this long after it ended (late ticks)
        self._forming: dict[str, Bar] = {}
        self._written: dict[str, int] = {}
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._disk_full = False

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="second-recorder", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()

    def _run(self) -> None:
        seq = self._hub.seq()
        store: SecondsStore | None = None
        try:
            while not self._stop.wait(self._interval):
                try:
                    store = store or SecondsStore(seconds_db())
                    seq = self.step(store, seq)
                except Exception as exc:   # a bad pass must not end the recording
                    log.warning("second recorder: %s", exc)
        finally:
            if store:
                store.close()

    def fold(self, ticks: list[Tick], now: float) -> dict[str, list[Bar]]:
        """Fold ticks into 1s bars. Returns the bars that are final (their second ended)."""
        done: dict[str, list[Bar]] = {}
        for tick in ticks:
            sec = int(tick.time)
            inst = tick.instrument
            if sec <= self._written.get(inst, -1):
                continue   # that second is already stored
            cur = self._forming.get(inst)
            if cur and sec < cur.time:
                continue
            if cur and sec == cur.time:
                self._forming[inst] = Bar(cur.time, cur.open, max(cur.high, tick.mid), min(cur.low, tick.mid),
                                          tick.mid, cur.volume + 1)
                continue
            if cur:
                done.setdefault(inst, []).append(cur)
            self._forming[inst] = Bar(sec, tick.mid, tick.mid, tick.mid, tick.mid, 1)
        for inst, cur in list(self._forming.items()):
            if cur.time + 1 + self._settle <= now:
                done.setdefault(inst, []).append(cur)
                del self._forming[inst]
        for inst, bars in done.items():
            self._written[inst] = bars[-1].time
        return done

    def step(self, store: Store, seq: int, now: float | None = None) -> int:
        top = self._hub.seq()
        ticks: list[Tick] = []
        for inst in self._instruments:
            got, _ = self._hub.after(inst, seq, top)
            ticks.extend(got)
        done = self.fold(ticks, now or time.time())
        if not done:
            return top
        free = shutil.disk_usage(seconds_db().parent).free
        if free < MIN_FREE_BYTES:
            if not self._disk_full:
                log.warning("second recorder paused: %d MB free", free >> 20)
            self._disk_full = True
            return top
        self._disk_full = False
        for inst, bars in done.items():
            store.upsert(inst, "S1", "M", bars)
            cov = store.coverage(inst, "S1", "M")
            start = cov[0] if cov else bars[0].time
            store.set_coverage(inst, "S1", "M", start, max(cov[1] if cov else 0, bars[-1].time + 1))
            prune(store, inst, "S1")
        return top


__all__ = ["SecondRecorder", "base_of", "get_bars", "is_seconds", "recent_bars", "servable"]
