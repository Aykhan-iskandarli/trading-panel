"""Read a TradingView "Export chart data" CSV made with the ZEN-indicator EXPORT copy.

Columns: time (UNIX seconds or ISO 8601), open, high, low, close, then the indicator plots. The
export plots are the columns whose title contains "EX " (TradingView may prefix the indicator
name). Missing values are empty or "NaN".
"""
import csv
import math
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path


@dataclass(frozen=True)
class Row:
    time: int                      # bar open, UTC epoch seconds
    open: float
    high: float
    low: float
    close: float
    ex: dict[str, float] = field(default_factory=dict)   # "SD bear" -> value (only non-NaN)


@dataclass(frozen=True)
class Event:
    module: str                    # sd | smt_fill | ssmt | smt_swing | smt_swing_mirror
    side: str                      # bull | bear
    key_time: int                  # sd: HTF candle open; others: chart bar the drawing appeared on
    price: float | None = None     # sd/ssmt/smt: the level; smt_fill: box top
    price2: float | None = None    # smt_fill: box bottom
    mask: int | None = None        # partners that diverged: 1 pair1, 2 pair2, 4 pair3
    extra: dict[str, float] = field(default_factory=dict)


def _num(text: str | None) -> float | None:
    if text is None:
        return None
    text = text.strip()
    if not text or text.lower() == "nan":
        return None
    try:
        value = float(text)
    except ValueError:
        return None
    return None if math.isnan(value) else value


def _time(text: str) -> int:
    text = text.strip()
    try:
        return int(float(text))
    except ValueError:
        return int(datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp())


def read_rows(path: Path) -> list[Row]:
    with path.open(newline="", encoding="utf-8-sig") as fh:
        reader = csv.DictReader(fh)
        fields = reader.fieldnames or []
        lower = {f.lower().strip(): f for f in fields}
        need = [lower.get(k) for k in ("time", "open", "high", "low", "close")]
        if any(n is None for n in need):
            raise ValueError(f"{path}: expected time/open/high/low/close columns, got {fields}")
        ex_cols = {f: f[f.index("EX ") + 3:].strip() for f in fields if "EX " in f}
        if not ex_cols:
            raise ValueError(f"{path}: no 'EX ...' columns — was the chart exported with the ZEN-indicator EXPORT copy?")
        rows = []
        for raw in reader:
            values = [_num(raw[n]) for n in need[1:]]          # type: ignore[index]
            if any(v is None for v in values):
                continue
            ex = {name: v for col, name in ex_cols.items() if (v := _num(raw.get(col))) is not None}
            rows.append(Row(_time(raw[need[0]]), *values, ex=ex))  # type: ignore[arg-type,index]
    rows.sort(key=lambda r: r.time)
    return rows


def events(rows: list[Row]) -> list[Event]:
    out: list[Event] = []
    for r in rows:
        x = r.ex
        for side in ("bear", "bull"):
            if f"SD {side}" in x and "SD candle time" in x:
                out.append(Event("sd", side, int(x["SD candle time"]), x[f"SD {side}"],
                                 mask=int(x.get(f"SD {side} mask", 0))))
            if f"SSMT {side}" in x:
                out.append(Event("ssmt", side, r.time, x[f"SSMT {side}"], mask=int(x.get(f"SSMT {side} mask", 0)),
                                 extra={"quarter": x.get("SSMT quarter", -1)}))
            if f"SMT {side}" in x:
                out.append(Event("smt_swing", side, r.time, x[f"SMT {side}"], mask=int(x.get(f"SMT {side} mask", 0))))
            if f"SMT mirror {side}" in x:
                out.append(Event("smt_swing_mirror", side, r.time, x[f"SMT mirror {side}"],
                                 mask=int(x.get(f"SMT mirror {side} mask", 0))))
        if x.get("SMTF new", 0) >= 1 and "SMTF top" in x:
            out.append(Event("smt_fill", "bull" if x.get("SMTF side", 1) > 0 else "bear", r.time, x["SMTF top"],
                             x.get("SMTF bottom"), mask=int(x.get("SMTF mask", 0)),
                             extra={"start": x.get("SMTF start", 0), "count": x["SMTF new"]}))
    return out
