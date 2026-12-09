"""Background OANDA sync for the Data page: one job at a time, in a thread, with per-series progress.

The job uses its own OANDA client and its own SQLite connection. Cancelling stops at the next page;
everything stored up to then stays (sync only fetches what is missing, so a new job continues).
"""
import threading
import time
import uuid
from collections.abc import Callable
from dataclasses import asdict, dataclass, field

from .config import db_path
from .source import MarketClient
from .store import Store
from .sync import SYNC_LOCK, sync_series

DAY = 86400


class JobError(RuntimeError):
    pass


class _Cancelled(Exception):
    pass


@dataclass
class SeriesProgress:
    instrument: str
    tf: str
    status: str = "queued"          # queued | running | done | failed | cancelled
    written: int = 0
    current: int | None = None      # open time of the last stored bar
    error: str | None = None


@dataclass
class SyncJob:
    id: str
    days: int
    start: int                      # requested range [start, end)
    end: int
    created: int
    status: str = "running"         # running | done | failed | cancelled
    finished: int | None = None
    items: list[SeriesProgress] = field(default_factory=list)


class JobManager:
    def __init__(self, client_factory: Callable[[], MarketClient] = MarketClient) -> None:
        self._lock = threading.Lock()
        self._job: SyncJob | None = None
        self._cancel = threading.Event()
        self._client_factory = client_factory
        self._thread: threading.Thread | None = None

    def snapshot(self) -> dict | None:
        with self._lock:
            return asdict(self._job) if self._job else None

    def start(self, instruments: list[str], tfs: list[str], days: int) -> dict:
        with self._lock:
            if self._job and self._job.status == "running":
                raise JobError("a sync is already running")
            now = int(time.time())
            self._job = SyncJob(id=uuid.uuid4().hex[:12], days=days, start=now - days * DAY, end=now, created=now,
                                items=[SeriesProgress(i, tf) for i in instruments for tf in tfs])
            self._cancel.clear()
            job = self._job
        self._thread = threading.Thread(target=self._run, args=(job,), name=f"sync-{job.id}", daemon=True)
        self._thread.start()
        return asdict(job)

    def cancel(self) -> bool:
        with self._lock:
            running = bool(self._job and self._job.status == "running")
        if running:
            self._cancel.set()
        return running

    def wait(self, timeout: float | None = None) -> None:
        if self._thread:
            self._thread.join(timeout)

    def _run(self, job: SyncJob) -> None:
        with SYNC_LOCK:   # waits for a running auto-sync pass (usually a few seconds)
            self._run_locked(job)

    def _run_locked(self, job: SyncJob) -> None:
        try:
            with self._client_factory() as client, Store(db_path()) as store:
                for item in job.items:
                    if self._cancel.is_set():
                        self._set(item, status="cancelled")
                        continue
                    self._set(item, status="running")

                    def progress(written: int, last: int, item: SeriesProgress = item) -> None:
                        self._set(item, written=written, current=last)
                        if self._cancel.is_set():
                            raise _Cancelled

                    try:
                        written = sync_series(client, store, item.instrument, item.tf, "M", job.start, job.end,
                                              log=lambda _msg: None, progress=progress)
                        self._set(item, status="done", written=written)
                    except _Cancelled:
                        self._set(item, status="cancelled")
                    except Exception as exc:  # one series failing must not stop the others
                        self._set(item, status="failed", error=str(exc)[:300])
            final = "cancelled" if self._cancel.is_set() else (
                "failed" if job.items and all(i.status == "failed" for i in job.items) else "done")
        except Exception as exc:   # e.g. no token: every series fails the same way
            for item in job.items:
                if item.status in ("queued", "running"):
                    self._set(item, status="failed", error=str(exc)[:300])
            final = "failed"
        with self._lock:
            job.status = final
            job.finished = int(time.time())

    def _set(self, item: SeriesProgress, **changes: object) -> None:
        with self._lock:
            for key, value in changes.items():
                setattr(item, key, value)


jobs = JobManager()
