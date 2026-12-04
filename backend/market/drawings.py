"""Chart drawings (trend lines, Fibonacci, positions, ...) saved per instrument in the market database.

A drawing is stored as one JSON document; the API validates its shape. Points are real UTC times
(epoch seconds) and prices, so a drawing stays in place on every timeframe and time zone.
Removing only marks the row, so an undo can bring it back with the same id.
"""
import json
import sqlite3
import time
from pathlib import Path

_SCHEMA = """
CREATE TABLE IF NOT EXISTS drawings (
    id         TEXT    PRIMARY KEY,
    instrument TEXT    NOT NULL,
    data       TEXT    NOT NULL,   -- the drawing as JSON
    updated    INTEGER NOT NULL,   -- UTC epoch seconds
    removed    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS drawings_instrument ON drawings (instrument, removed);
"""


class DrawingStore:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(path, check_same_thread=False)
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._conn.executescript(_SCHEMA)

    def close(self) -> None:
        self._conn.close()

    def __enter__(self) -> "DrawingStore":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def list(self, instrument: str) -> list[dict]:
        rows = self._conn.execute(
            "SELECT data FROM drawings WHERE instrument = ? AND removed = 0 ORDER BY rowid", (instrument,))
        return [json.loads(r[0]) for r in rows]

    def put(self, drawing_id: str, instrument: str, data: dict) -> None:
        with self._conn:
            self._conn.execute(
                "INSERT INTO drawings (id, instrument, data, updated, removed) VALUES (?, ?, ?, ?, 0) "
                "ON CONFLICT(id) DO UPDATE SET instrument = excluded.instrument, data = excluded.data, "
                "updated = excluded.updated, removed = 0",
                (drawing_id, instrument, json.dumps(data, separators=(",", ":")), int(time.time())))

    def remove(self, drawing_id: str) -> bool:
        with self._conn:
            cur = self._conn.execute("UPDATE drawings SET removed = 1, updated = ? WHERE id = ? AND removed = 0",
                                     (int(time.time()), drawing_id))
        return cur.rowcount > 0

    def remove_all(self, instrument: str) -> int:
        with self._conn:
            cur = self._conn.execute(
                "UPDATE drawings SET removed = 1, updated = ? WHERE instrument = ? AND removed = 0",
                (int(time.time()), instrument))
        return cur.rowcount
