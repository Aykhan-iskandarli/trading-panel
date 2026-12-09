"""Local candle store (SQLite, backend/data/market.db).

Only complete candles are stored. `coverage` remembers which [start, end) range of each series
has been synced, so a sync only asks OANDA for what is missing, and a closed market (weekend,
holiday) is not mistaken for a gap to re-fetch.
"""
import sqlite3
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from pathlib import Path

from .bars import Bar
from .config import DB_PATH

_SCHEMA = """
CREATE TABLE IF NOT EXISTS candles (
    instrument TEXT    NOT NULL,
    tf         TEXT    NOT NULL,
    price      TEXT    NOT NULL,  -- 'M' mid / 'B' bid / 'A' ask
    time       INTEGER NOT NULL,  -- bar open time, UTC epoch seconds
    open       REAL    NOT NULL,
    high       REAL    NOT NULL,
    low        REAL    NOT NULL,
    close      REAL    NOT NULL,
    volume     INTEGER NOT NULL,
    PRIMARY KEY (instrument, tf, price, time)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS coverage (
    instrument TEXT    NOT NULL,
    tf         TEXT    NOT NULL,
    price      TEXT    NOT NULL,
    start      INTEGER NOT NULL,  -- synced range [start, end), UTC epoch seconds
    end        INTEGER NOT NULL,
    PRIMARY KEY (instrument, tf, price)
) WITHOUT ROWID;
"""


@dataclass(frozen=True)
class SeriesInfo:
    instrument: str
    tf: str
    price: str
    count: int
    first: int | None
    last: int | None
    coverage_start: int | None
    coverage_end: int | None


class Store:
    def __init__(self, path: Path = DB_PATH) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        # FastAPI may open the connection (dependency) and use it (endpoint) on different pool
        # threads. Each request owns its connection and uses it sequentially, so this is safe.
        self._conn = sqlite3.connect(path, check_same_thread=False)
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._conn.execute("PRAGMA synchronous=NORMAL")
        self._conn.executescript(_SCHEMA)

    def close(self) -> None:
        self._conn.close()

    def __enter__(self) -> "Store":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def upsert(self, instrument: str, tf: str, price: str, bars: Iterable[Bar]) -> int:
        rows = [(instrument, tf, price, b.time, b.open, b.high, b.low, b.close, b.volume) for b in bars]
        if not rows:
            return 0
        with self._conn:
            self._conn.executemany(
                "INSERT OR REPLACE INTO candles (instrument, tf, price, time, open, high, low, close, volume) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)", rows)
        return len(rows)

    def coverage(self, instrument: str, tf: str, price: str) -> tuple[int, int] | None:
        row = self._conn.execute(
            "SELECT start, end FROM coverage WHERE instrument = ? AND tf = ? AND price = ?",
            (instrument, tf, price)).fetchone()
        return (row[0], row[1]) if row else None

    def set_coverage(self, instrument: str, tf: str, price: str, start: int, end: int) -> None:
        with self._conn:
            self._conn.execute(
                "INSERT OR REPLACE INTO coverage (instrument, tf, price, start, end) VALUES (?, ?, ?, ?, ?)",
                (instrument, tf, price, start, end))

    def delete_before(self, instrument: str, tf: str, price: str, before: int) -> int:
        """Drop the bars that open before `before` (history past what is kept)."""
        with self._conn:
            cur = self._conn.execute(
                "DELETE FROM candles WHERE instrument = ? AND tf = ? AND price = ? AND time < ?",
                (instrument, tf, price, before))
        return cur.rowcount

    def read(self, instrument: str, tf: str, price: str = "M", start: int | None = None,
             end: int | None = None, limit: int | None = None) -> list[Bar]:
        """Bars with open time in [start, end), oldest first.

        With `limit`: the first `limit` bars after `start` when `start` is given, otherwise the
        LAST `limit` bars before `end` (what a chart needs when it scrolls left).
        """
        sql = "SELECT time, open, high, low, close, volume FROM candles WHERE instrument = ? AND tf = ? AND price = ?"
        params: list[object] = [instrument, tf, price]
        if start is not None:
            sql += " AND time >= ?"
            params.append(start)
        if end is not None:
            sql += " AND time < ?"
            params.append(end)
        newest_first = limit is not None and start is None
        sql += " ORDER BY time DESC" if newest_first else " ORDER BY time"
        if limit is not None:
            sql += " LIMIT ?"
            params.append(limit)
        bars = [Bar(*row) for row in self._conn.execute(sql, params)]
        if newest_first:
            bars.reverse()
        return bars

    def series(self) -> list[SeriesInfo]:
        rows = self._conn.execute("""
            SELECT c.instrument, c.tf, c.price, c.n, c.first, c.last, v.start, v.end
            FROM (SELECT instrument, tf, price, COUNT(*) AS n, MIN(time) AS first, MAX(time) AS last
                  FROM candles GROUP BY instrument, tf, price) AS c
            LEFT JOIN coverage AS v USING (instrument, tf, price)
            ORDER BY c.instrument, c.tf, c.price""").fetchall()
        return [SeriesInfo(*row) for row in rows]

    def times(self, instrument: str, tf: str, price: str = "M") -> Sequence[int]:
        return [r[0] for r in self._conn.execute(
            "SELECT time FROM candles WHERE instrument = ? AND tf = ? AND price = ? ORDER BY time",
            (instrument, tf, price))]
