"""Chart drawings (trend lines, Fibonacci, positions, ...) saved per user and instrument in the market database.

`owner` is the user's storage key (api/owner.py): "" for the local / original user, "tg<id>" for
the group's members, so one member's drawings never show on another member's chart.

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
"""
_INDEX = "CREATE INDEX IF NOT EXISTS drawings_owner ON drawings (owner, instrument, removed)"


class DrawingStore:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(path, check_same_thread=False)
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._conn.executescript(_SCHEMA)
        columns = {r[1] for r in self._conn.execute("PRAGMA table_info(drawings)")}
        if "owner" not in columns:   # databases from before per-user drawings: all rows are the original user's
            with self._conn:
                self._conn.execute("ALTER TABLE drawings ADD COLUMN owner TEXT NOT NULL DEFAULT ''")
        self._conn.execute(_INDEX)

    def close(self) -> None:
        self._conn.close()

    def __enter__(self) -> "DrawingStore":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def list(self, instrument: str, owner: str = "") -> list[dict]:
        rows = self._conn.execute(
            "SELECT data FROM drawings WHERE owner = ? AND instrument = ? AND removed = 0 ORDER BY rowid",
            (owner, instrument))
        return [json.loads(r[0]) for r in rows]

    def put(self, drawing_id: str, instrument: str, data: dict, owner: str = "") -> bool:
        """Insert or update; an id that belongs to another user is left alone (False)."""
        with self._conn:
            cur = self._conn.execute(
                "INSERT INTO drawings (id, owner, instrument, data, updated, removed) VALUES (?, ?, ?, ?, ?, 0) "
                "ON CONFLICT(id) DO UPDATE SET instrument = excluded.instrument, data = excluded.data, "
                "updated = excluded.updated, removed = 0 WHERE drawings.owner = excluded.owner",
                (drawing_id, owner, instrument, json.dumps(data, separators=(",", ":")), int(time.time())))
        return cur.rowcount > 0

    def remove(self, drawing_id: str, owner: str = "") -> bool:
        with self._conn:
            cur = self._conn.execute(
                "UPDATE drawings SET removed = 1, updated = ? WHERE id = ? AND owner = ? AND removed = 0",
                (int(time.time()), drawing_id, owner))
        return cur.rowcount > 0

    def remove_all(self, instrument: str, owner: str = "") -> int:
        with self._conn:
            cur = self._conn.execute(
                "UPDATE drawings SET removed = 1, updated = ? WHERE owner = ? AND instrument = ? AND removed = 0",
                (int(time.time()), owner, instrument))
        return cur.rowcount
