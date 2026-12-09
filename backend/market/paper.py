"""Paper trading: demo accounts that fill orders against the market's own prices.

Two accounts: "live" trades on real-time prices (and catches up from stored M1 bars after the app
was closed, so a limit order that was touched meanwhile is still filled), "replay" trades on the
bar-replay clock (the frontend says how far the replay got; the fills come from the same M1 bars).

Every fill opens its own position with its own TP / SL (no netting), so each trade is one row of
the journal. Prices are mid prices; costs are a commission per lot and side.

Fill rules for one price event (an M1 bar, or a tick = a bar with open = high = low = close):
- limit buy  fills when low <= price,  at its price (TradingView: a limit fills at the limit)
- limit sell fills when high >= price, at its price
- stop buy   fills when high >= price, at price, or the open if the bar gapped above (slippage)
- stop sell  fills when low <= price,  at price, or the open if the bar gapped below
- a TP is a limit (exits at the TP), an SL a stop (exits at the SL or the worse gap open);
  the SL is checked first: when one bar reaches both, the loss is assumed.
Only orders / positions that existed when the bar opened take part, so a bar never fills what was
placed inside it.
"""
import json
import sqlite3
import threading
import time
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Literal

from .bars import Bar

AccountName = Literal["live", "replay"]
Side = Literal["buy", "sell"]
OrderType = Literal["market", "limit", "stop"]

DEFAULT_BALANCE = 10_000.0
MINUTE = 60

# Money per 1.0 price move of one lot: a standard lot for spot, the CME multiplier for micros.
LOT_SIZES: dict[str, float] = {
    "XAU_USD": 100, "XAU_EUR": 100, "XAG_USD": 5000, "XAG_EUR": 5000, "XCU_USD": 25000,
    "MGC1": 10, "SIL1": 1000, "MHG1": 2500,
    "BTC_USD": 1, "ETH_USD": 1,
}


def lot_size(instrument: str) -> float:
    if instrument in LOT_SIZES:
        return LOT_SIZES[instrument]
    parts = instrument.split("_")
    return 100_000 if len(parts) == 2 and all(len(p) == 3 for p in parts) else 1


class PaperError(ValueError):
    """A request the account cannot take (shown to the user as is)."""


@dataclass
class Order:
    id: str
    instrument: str
    side: Side
    type: OrderType
    qty: float
    price: float | None
    tp: float | None
    sl: float | None
    time: float             # when it was placed (account clock)


@dataclass
class Position:
    id: str
    instrument: str
    side: Side
    qty: float
    entry: float
    tp: float | None
    sl: float | None
    time: float             # when it was filled
    risk_sl: float | None   # the SL at the fill, for the trade's R


@dataclass
class Trade:
    id: str
    instrument: str
    side: Side
    qty: float
    entry: float
    exit: float
    open_time: float
    close_time: float
    pnl: float              # after commission
    commission: float
    reason: str             # "tp" | "sl" | "manual"
    risk: float | None      # money at risk at the entry (from the SL), None without an SL


@dataclass
class Account:
    name: str
    initial: float = DEFAULT_BALANCE
    balance: float = DEFAULT_BALANCE
    commission: float = 0.0                         # per lot and side
    seq: int = 0
    clock: float = 0.0                              # replay: the replay clock; live: last update
    processed: dict[str, float] = field(default_factory=dict)   # instrument -> bars done up to here
    prices: dict[str, float] = field(default_factory=dict)      # instrument -> last price seen
    orders: list[Order] = field(default_factory=list)
    positions: list[Position] = field(default_factory=list)
    history: list[Trade] = field(default_factory=list)

    @classmethod
    def from_dict(cls, raw: dict) -> "Account":
        acc = cls(name=raw["name"])
        for key in ("initial", "balance", "commission", "seq", "clock", "processed", "prices"):
            if key in raw:
                setattr(acc, key, raw[key])
        acc.orders = [Order(**o) for o in raw.get("orders", [])]
        acc.positions = [Position(**p) for p in raw.get("positions", [])]
        acc.history = [Trade(**t) for t in raw.get("history", [])]
        return acc

    def to_dict(self) -> dict:
        return asdict(self)

    def next_id(self, prefix: str) -> str:
        self.seq += 1
        return f"{prefix}{self.seq}"

    def active_instruments(self) -> set[str]:
        return {o.instrument for o in self.orders} | {p.instrument for p in self.positions}


# ---- pure account operations -----------------------------------------------------------------

def _sign(side: Side) -> int:
    return 1 if side == "buy" else -1


def check_brackets(side: Side, entry: float, tp: float | None, sl: float | None) -> None:
    s = _sign(side)
    if tp is not None and (tp - entry) * s <= 0:
        raise PaperError("TP must be above the entry for a buy and below it for a sell")
    if sl is not None and (entry - sl) * s <= 0:
        raise PaperError("SL must be below the entry for a buy and above it for a sell")


def _fill(acc: Account, order: Order, price: float, t: float) -> Position:
    acc.balance -= order.qty * acc.commission
    pos = Position(id=acc.next_id("p"), instrument=order.instrument, side=order.side, qty=order.qty,
                   entry=price, tp=order.tp, sl=order.sl, time=t, risk_sl=order.sl)
    acc.positions.append(pos)
    return pos


def place_order(acc: Account, instrument: str, side: Side, type_: OrderType, qty: float,
                price: float | None, tp: float | None, sl: float | None, now: float,
                market_price: float | None) -> Order | Position:
    """A new order. Market orders (and limit / stop orders already on the right side of the
    market) fill at once and return the position; the others wait and return the order."""
    if qty <= 0:
        raise PaperError("quantity must be above 0")
    if type_ != "market" and (price is None or price <= 0):
        raise PaperError("a limit / stop order needs a price")
    if type_ == "market" and market_price is None:
        raise PaperError("no current price for this instrument (market closed or no data)")
    s = _sign(side)
    marketable = market_price is not None and type_ != "market" and (
        (type_ == "limit" and (market_price - price) * s <= 0)
        or (type_ == "stop" and (market_price - price) * s >= 0))
    entry = market_price if type_ == "market" or marketable else price
    check_brackets(side, entry, tp, sl)
    order = Order(id=acc.next_id("o"), instrument=instrument, side=side, type=type_, qty=qty,
                  price=None if type_ == "market" else price, tp=tp, sl=sl, time=now)
    acc.processed.setdefault(instrument, now)
    if market_price is not None:
        acc.prices[instrument] = market_price
    if type_ == "market" or marketable:
        return _fill(acc, order, entry, now)
    acc.orders.append(order)
    return order


def close_position(acc: Account, pos: Position, price: float, t: float, reason: str) -> Trade:
    lot = lot_size(pos.instrument)
    commission = pos.qty * acc.commission
    gross = (price - pos.entry) * _sign(pos.side) * pos.qty * lot
    risk = abs(pos.entry - pos.risk_sl) * pos.qty * lot if pos.risk_sl is not None else None
    trade = Trade(id=acc.next_id("t"), instrument=pos.instrument, side=pos.side, qty=pos.qty, entry=pos.entry,
                  exit=price, open_time=pos.time, close_time=t, pnl=gross - commission - pos.qty * acc.commission,
                  commission=2 * commission, reason=reason, risk=risk)
    # the opening commission was taken at the fill; the balance gets the gross minus the closing one
    acc.balance += gross - commission
    acc.positions = [p for p in acc.positions if p.id != pos.id]
    acc.history.append(trade)
    return trade


def on_bar(acc: Account, instrument: str, start: float, end: float, o: float, h: float, low: float,
           c: float) -> bool:
    """One price event of `instrument` lasting [start, end). True when something changed."""
    changed = False
    for order in [x for x in acc.orders if x.instrument == instrument and x.time <= start]:
        s = _sign(order.side)
        p = order.price
        if order.type == "limit":
            hit = low <= p if s > 0 else h >= p
            fill = p
        else:
            hit = h >= p if s > 0 else low <= p
            fill = max(p, o) if s > 0 else min(p, o)
        if hit:
            acc.orders = [x for x in acc.orders if x.id != order.id]
            _fill(acc, order, fill, end)
            changed = True
    for pos in [x for x in acc.positions if x.instrument == instrument and x.time <= start]:
        s = _sign(pos.side)
        if pos.sl is not None and (low <= pos.sl if s > 0 else h >= pos.sl):
            close_position(acc, pos, min(pos.sl, o) if s > 0 else max(pos.sl, o), end, "sl")
            changed = True
        elif pos.tp is not None and (h >= pos.tp if s > 0 else low <= pos.tp):
            close_position(acc, pos, pos.tp, end, "tp")
            changed = True
    acc.prices[instrument] = c
    return changed


ReadBars = Callable[[str, int, int], list[Bar]]


def advance(acc: Account, until: float, read_bars: ReadBars) -> bool:
    """Run the stored M1 bars that ended by `until` through the account's orders and positions."""
    changed = False
    for instrument in sorted(acc.active_instruments()):
        done = acc.processed.get(instrument, until)
        start = int(done // MINUTE * MINUTE)
        for bar in read_bars(instrument, start, int(until)):
            end = bar.time + MINUTE
            if end > until or bar.time < start:
                continue
            changed |= on_bar(acc, instrument, bar.time, end, bar.open, bar.high, bar.low, bar.close)
            acc.processed[instrument] = end
        if instrument not in acc.active_instruments():
            acc.processed.pop(instrument, None)
    return changed


def start_replay(acc: Account, t: float, last_prices: dict[str, float]) -> None:
    """A new replay session from `t`: positions and orders of the old one go (the journal stays)."""
    acc.orders = []
    acc.positions = []
    acc.processed = {}
    acc.prices = dict(last_prices)
    acc.clock = t


def reset(acc: Account, balance: float, commission: float) -> None:
    fresh = Account(name=acc.name, initial=balance, balance=balance, commission=commission)
    acc.__dict__.update(fresh.__dict__)


# ---- storage ---------------------------------------------------------------------------------

_SCHEMA = """
CREATE TABLE IF NOT EXISTS paper_accounts (
    name    TEXT    PRIMARY KEY,
    data    TEXT    NOT NULL,
    updated INTEGER NOT NULL
);
"""


class PaperStore:
    def __init__(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(path, check_same_thread=False)
        self._conn.execute("PRAGMA journal_mode=WAL")
        self._conn.executescript(_SCHEMA)

    def close(self) -> None:
        self._conn.close()

    # Each user has their own "live" and "replay" accounts, stored as "<owner>:<name>"
    # ("" owner = the local / original user: just "live" / "replay", as before per-user accounts).
    @staticmethod
    def key(name: str, owner: str = "") -> str:
        return f"{owner}:{name}" if owner else name

    def load(self, name: str, owner: str = "") -> Account:
        row = self._conn.execute("SELECT data FROM paper_accounts WHERE name = ?", (self.key(name, owner),)).fetchone()
        acc = Account.from_dict(json.loads(row[0])) if row else Account(name=name)
        acc.name = name
        return acc

    def save(self, acc: Account, owner: str = "") -> None:
        with self._conn:
            self._conn.execute(
                "INSERT INTO paper_accounts (name, data, updated) VALUES (?, ?, ?) "
                "ON CONFLICT(name) DO UPDATE SET data = excluded.data, updated = excluded.updated",
                (self.key(acc.name, owner), json.dumps(acc.to_dict(), separators=(",", ":")), int(time.time())))

    def owners(self, name: str) -> list[str]:
        """The owners that have an account called `name` (the live engine runs every live account)."""
        rows = self._conn.execute("SELECT name FROM paper_accounts WHERE name = ? OR name LIKE ?",
                                  (name, f"%:{name}"))
        return [r[0][: -len(name) - 1] if r[0] != name else "" for r in rows]


# One lock for every account change: the API (thread pool) and the live engine thread.
LOCK = threading.RLock()
