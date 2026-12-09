"""Live data: OANDA's price stream, a minute-by-minute auto sync, and the forming bar of a chart.

- PriceHub: one background thread holds ONE OANDA price stream for the synced OANDA instruments,
  a second one polls Binance's last prices every second for the crypto ones; both keep the recent
  ticks (mid / trade prices) in memory, numbered, so any number of chart streams can read
  "everything after tick n" without missing one.
- AutoSync: every minute, for each series that was synced once, stores the candles that closed
  since then (only what is missing, see sync.sync_series). The chart's history stays complete
  even when the panel was off for a while.
- LiveSeries: the bars one chart (instrument, timeframe) needs live: the newest candles from
  OANDA (closed ones plus the one still forming), then every tick folded into the forming bar.
  When a bar closes, OANDA's official candle replaces the tick-built one a few seconds later.
"""
import logging
import threading
import time
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass

from .bars import Bar
from .config import db_path, oanda_status
from .binance import BinanceClient
from .instruments import SYNC_INSTRUMENTS, calendar_of, source_of
from .oanda import OandaClient, Tick
from .resample import FX, Calendar, bucket_end, bucket_start
from .source import MarketClient
from .store import Store
from .sync import SYNC_LOCK, sync_series
from .series import _fits
from .timeframes import OANDA_GRANULARITIES, is_seconds, tf_seconds

log = logging.getLogger("market.live")

TICKS_KEPT = 5000            # per instrument; a chart stream reads them every ~250 ms
MAX_RECENT_BARS = 4000       # how far back a chart stream may ask OANDA for candles it lacks
OFFICIAL_DELAY = 3.0         # seconds after a bar closes before OANDA's own candle is asked for
BINANCE_POLL = 1.0           # seconds between Binance last-price reads


class PriceHub:
    def __init__(self, client_factory: Callable[[], OandaClient] = OandaClient,
                 instruments: tuple[str, ...] = SYNC_INSTRUMENTS,
                 binance_factory: Callable[[], BinanceClient] = BinanceClient) -> None:
        self._client_factory = client_factory
        self._binance_factory = binance_factory
        self._instruments = [i for i in instruments if source_of(i) == "oanda"]
        self._crypto = [i for i in instruments if source_of(i) == "binance"]
        self._crypto_state = "off"   # connected | error | off: the Binance poller, apart from OANDA's stream
        self._crypto_thread: threading.Thread | None = None
        self._lock = threading.Lock()
        self._ticks: dict[str, deque[tuple[int, Tick]]] = {i: deque(maxlen=TICKS_KEPT) for i in instruments}
        self._seq = 0
        self._state = "off"          # off | no_token | connecting | connected | error
        self._error: str | None = None
        self._last_tick: float | None = None
        self._last_heartbeat: float | None = None
        self._stop = threading.Event()
        self._reconnect = threading.Event()
        self._thread: threading.Thread | None = None

    # --- reading -------------------------------------------------------------------------------
    def seq(self) -> int:
        with self._lock:
            return self._seq

    def after(self, instrument: str, seq: int, upto: int | None = None) -> tuple[list[Tick], int]:
        """Ticks of `instrument` numbered above `seq` (and not above `upto`), and the number to pass
        next time."""
        with self._lock:
            ticks = self._ticks.get(instrument)
            top = self._seq if upto is None else upto
            return ([t for n, t in ticks if seq < n <= top] if ticks else []), top

    def last(self, instrument: str) -> Tick | None:
        """The newest tick of `instrument` still in memory."""
        with self._lock:
            ticks = self._ticks.get(instrument)
            return ticks[-1][1] if ticks else None

    def feed(self, instrument: str) -> dict[str, object]:
        """A chart's view of its own feed: the state of its source and ITS newest tick. (Binance
        ticks every second; one shared "last tick" made closed OANDA markets look live.)"""
        last = self.last(instrument)
        with self._lock:
            state = self._crypto_state if source_of(instrument) == "binance" else self._state
        return {"state": state, "last_tick": last.time if last else None}

    def status(self) -> dict[str, object]:
        with self._lock:
            return {"state": self._state, "error": self._error, "last_tick": self._last_tick,
                    "last_heartbeat": self._last_heartbeat}

    # --- writing (the stream thread; tests call push directly) -----------------------------------
    def push(self, tick: Tick) -> None:
        with self._lock:
            ticks = self._ticks.get(tick.instrument)
            if ticks is None:
                return
            self._seq += 1
            ticks.append((self._seq, tick))
            if source_of(tick.instrument) == "oanda":
                self._last_tick = tick.time   # status() describes the OANDA stream only

    def _set(self, state: str, error: str | None = None) -> None:
        with self._lock:
            self._state, self._error = state, error

    # --- lifecycle -----------------------------------------------------------------------------
    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="price-hub", daemon=True)
        self._thread.start()
        if self._crypto:
            self._crypto_thread = threading.Thread(target=self._run_crypto, name="price-hub-crypto", daemon=True)
            self._crypto_thread.start()

    def stop(self) -> None:
        self._stop.set()
        self._reconnect.set()

    def reconnect(self) -> None:
        """The token changed: drop the stream and open it again with the new settings."""
        self._reconnect.set()

    def _run(self) -> None:
        backoff = 2.0
        while not self._stop.is_set():
            self._reconnect.clear()
            if not oanda_status()["configured"]:
                self._set("no_token")
                self._reconnect.wait(5)
                continue
            try:
                self._set("connecting")
                with self._client_factory() as client:
                    account = client.account_id()
                    for tick in client.prices(account, self._instruments):
                        if self._state != "connected":
                            self._set("connected")
                            backoff = 2.0
                        if tick is None:
                            with self._lock:
                                self._last_heartbeat = time.time()
                        else:
                            self.push(tick)
                        if self._stop.is_set() or self._reconnect.is_set():
                            break
                if not (self._stop.is_set() or self._reconnect.is_set()):
                    raise ConnectionError("the price stream ended")
            except Exception as exc:  # network drop, OANDA restart, bad token: retry with backoff
                log.warning("price stream: %s", exc)
                self._set("error", str(exc)[:300])
                self._reconnect.wait(backoff)
                backoff = min(backoff * 2, 60.0)
        self._set("off")

    def _run_crypto(self) -> None:
        """Binance has no keyless price stream over plain HTTP: read the last prices every second and
        push the ones that moved. A failure only delays crypto ticks; OANDA's status is untouched."""
        last: dict[str, float] = {}
        delay = BINANCE_POLL
        client: BinanceClient | None = None
        while not self._stop.wait(delay):
            try:
                client = client or self._binance_factory()
                for tick in client.prices(self._crypto):
                    if last.get(tick.instrument) != tick.mid:
                        last[tick.instrument] = tick.mid
                        self.push(tick)
                with self._lock:
                    self._crypto_state = "connected"
                delay = BINANCE_POLL
            except Exception as exc:
                log.warning("binance prices: %s", exc)
                with self._lock:
                    self._crypto_state = "error"
                delay = min(delay * 2, 30.0)
        if client:
            client.close()


class AutoSync:
    """Each minute (a few seconds past it, when OANDA has closed the candle), sync what is missing."""

    def __init__(self, client_factory: Callable[[], MarketClient] = MarketClient, interval: float = 60.0,
                 settle: float = 3.0) -> None:
        self._client_factory = client_factory
        self._interval = interval
        self._settle = settle
        self._lock = threading.Lock()
        self._last_run: int | None = None
        self._last_written = 0
        self._error: str | None = None
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def status(self) -> dict[str, object]:
        with self._lock:
            return {"running": bool(self._thread and self._thread.is_alive()), "last_run": self._last_run,
                    "written": self._last_written, "error": self._error, "interval": int(self._interval)}

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, name="auto-sync", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()

    def _run(self) -> None:
        delay = 1.0   # first pass right away: fill whatever closed while the panel was off
        while not self._stop.wait(delay):
            self.tick()
            now = time.time()
            delay = self._interval - now % self._interval + self._settle

    def tick(self, now: int | None = None) -> int:
        """One pass over every stored series. Skipped while a Data-page sync holds the lock."""
        if not SYNC_LOCK.acquire(blocking=False):
            return 0
        oanda_ok = bool(oanda_status()["configured"])
        now = now or int(time.time())
        written = 0
        errors: list[str] = []
        client: MarketClient | None = None
        try:
            with Store(db_path()) as store:
                for s in store.series():
                    if s.price != "M" or s.tf not in OANDA_GRANULARITIES or s.coverage_start is None \
                            or s.coverage_end is None:
                        continue
                    if s.coverage_end + tf_seconds(s.tf) > now:
                        continue   # the next candle of this series has not closed yet
                    if not oanda_ok and source_of(s.instrument) == "oanda":
                        continue   # no token: only crypto (Binance, keyless) can be synced
                    if source_of(s.instrument) == "databento":
                        continue   # paid history, downloaded on request only
                    try:
                        client = client or self._client_factory()
                        written += sync_series(client, store, s.instrument, s.tf, "M", s.coverage_start, now,
                                               log=lambda _msg: None)
                    except Exception as exc:   # one series failing must not stop the others
                        errors.append(f"{s.instrument} {s.tf}: {exc}"[:200])
        except Exception as exc:
            errors.append(str(exc)[:200])
        finally:
            if client:
                client.close()
            SYNC_LOCK.release()
        with self._lock:
            self._last_run = now
            self._last_written = written
            self._error = "; ".join(errors[:3]) or None
        return written


@dataclass
class LiveBar:
    time: int
    open: float
    high: float
    low: float
    close: float
    volume: int
    complete: bool

    def out(self) -> dict[str, object]:
        return {"time": self.time, "open": self.open, "high": self.high, "low": self.low, "close": self.close,
                "volume": self.volume, "complete": self.complete}


def _aggregate(rows: list[tuple[Bar, bool]], tf: str, base_step: int, cal: Calendar = FX) -> list[LiveBar]:
    """Base candles (e.g. M1) into `tf` buckets; a bucket is complete when its last base minute closed."""
    out: list[LiveBar] = []
    closed_until = max((b.time + base_step for b, done in rows if done), default=0)
    for bar, _done in rows:
        b = bucket_start(bar.time, tf, cal)
        if out and out[-1].time == b:
            cur = out[-1]
            cur.high, cur.low, cur.close = max(cur.high, bar.high), min(cur.low, bar.low), bar.close
            cur.volume += bar.volume
        else:
            out.append(LiveBar(b, bar.open, bar.high, bar.low, bar.close, bar.volume, False))
    for cur in out:
        cur.complete = bucket_end(cur.time, tf, cal) <= closed_until
    return out


def fetch_recent(client: MarketClient | OandaClient, instrument: str, tf: str, since: int,
                 now: int | None = None) -> list[LiveBar]:
    """OANDA's candles of `tf` from the bucket holding `since` to now, the forming one last.

    Timeframes OANDA has no granularity for (M3) are built from M1.
    """
    now = now or int(time.time())
    if is_seconds(tf):
        # Second bars: OANDA's S5 (Binance's 1s) folded into tf. OANDA's S1 comes from the
        # recorded price stream instead (see seconds.recent_bars), never from this client.
        base_tf = "S1" if source_of(instrument) == "binance" else "S5"
        native = tf == base_tf
    else:
        native = tf in OANDA_GRANULARITIES
        # The largest OANDA candle that builds tf (H8 from H4, 1M from D): one request reaches now.
        base_tf = tf if native else max((g for g in OANDA_GRANULARITIES if _fits(g, tf)), key=tf_seconds,
                                        default="M1")
    base_step = tf_seconds(base_tf)
    cal = calendar_of(instrument)
    window = MAX_RECENT_BARS * tf_seconds(tf)
    if is_seconds(tf):
        # one request: OANDA gives 5000 candles, Binance 1000; start late enough to reach now
        window = min(window, (900 if base_tf == "S1" else 4500) * base_step)
    start = bucket_start(max(since, now - window), tf, cal)
    rows = client.recent(instrument, base_tf, start)
    if native:
        return [LiveBar(b.time, b.open, b.high, b.low, b.close, b.volume, done) for b, done in rows]
    return _aggregate(rows, tf, base_step, cal)


class LiveSeries:
    """The live bars of one chart. Feed it OANDA's candles (`merge`) and ticks (`apply`)."""

    def __init__(self, instrument: str, tf: str) -> None:
        self.instrument = instrument
        self.tf = tf
        self.cal = calendar_of(instrument)
        self.forming: LiveBar | None = None
        self.official_due: tuple[float, int] | None = None   # (when, bucket to re-ask from)

    def merge(self, bars: list[LiveBar]) -> list[LiveBar]:
        """Take OANDA's candles; the forming one keeps the extremes ticks already saw. Returns what to send."""
        if not bars:
            return []
        last = bars[-1]
        if not last.complete:
            mine = self.forming
            if mine and mine.time == last.time:
                last.high, last.low = max(last.high, mine.high), min(last.low, mine.low)
            self.forming = last
        elif self.forming and self.forming.time <= last.time:
            self.forming = None
        return bars

    def apply(self, ticks: list[Tick], now: float | None = None) -> list[LiveBar]:
        """Fold ticks in. Returns the bars that changed: bars that just closed, then the forming one."""
        closed: list[LiveBar] = []
        touched = False
        for tick in ticks:
            b = bucket_start(int(tick.time), self.tf, self.cal)
            cur = self.forming
            if cur and b < cur.time:
                continue   # an old tick: that bar is already OANDA's
            touched = True
            if cur and b == cur.time:
                cur.high, cur.low, cur.close = max(cur.high, tick.mid), min(cur.low, tick.mid), tick.mid
                cur.volume += 1
                continue
            if cur:
                cur.complete = True
                closed.append(cur)
                # ask OANDA for the closed candle once it is final (not for second bars: one
                # request every few seconds per chart; the tick-built bar is what TradingView shows)
                if not is_seconds(self.tf):
                    self.official_due = ((now or time.time()) + OFFICIAL_DELAY, cur.time)
            self.forming = LiveBar(b, tick.mid, tick.mid, tick.mid, tick.mid, 1, False)
        return closed + [self.forming] if touched and self.forming else closed


hub = PriceHub()
autosync = AutoSync()
