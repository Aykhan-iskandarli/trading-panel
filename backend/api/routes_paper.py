"""Paper trading (demo accounts): GET /api/paper/{account}, orders, positions, history, reset,
and POST /api/paper/replay/clock for the bar replay."""
import time
from collections.abc import Iterator
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, status
from pydantic import BaseModel, Field

from market.config import db_path
from market.instruments import INSTRUMENTS
from market.live import hub
from market.paper import (
    LOCK,
    Account,
    PaperError,
    PaperStore,
    advance,
    check_brackets,
    close_position,
    lot_size,
    place_order,
    reset,
    start_replay,
)
from market.paper_live import bar_reader, last_close, live_price
from market.store import Store

from .access import owner_of
from .deps import check_instrument

router = APIRouter(prefix="/api/paper")

AccountName = Literal["live", "replay"]
AccountPath = Annotated[AccountName, Path()]


class OrderOut(BaseModel):
    id: str
    instrument: str
    side: Literal["buy", "sell"]
    type: Literal["market", "limit", "stop"]
    qty: float
    price: float | None
    tp: float | None
    sl: float | None
    time: float


class PositionOut(BaseModel):
    id: str
    instrument: str
    side: Literal["buy", "sell"]
    qty: float
    entry: float
    tp: float | None
    sl: float | None
    time: float
    price: float | None        # current price
    pnl: float | None          # open PnL at that price (before the closing commission)


class TradeOut(BaseModel):
    id: str
    instrument: str
    side: Literal["buy", "sell"]
    qty: float
    entry: float
    exit: float
    open_time: float
    close_time: float
    pnl: float
    commission: float
    reason: str
    risk: float | None


class AccountOut(BaseModel):
    name: AccountName
    initial: float
    balance: float
    equity: float
    open_pnl: float
    commission: float
    clock: float
    orders: list[OrderOut]
    positions: list[PositionOut]
    history: list[TradeOut]
    prices: dict[str, float]       # current price of every instrument with something open
    lot_sizes: dict[str, float]    # every instrument


class OrderIn(BaseModel):
    instrument: str
    side: Literal["buy", "sell"]
    type: Literal["market", "limit", "stop"] = "market"
    qty: float = Field(gt=0, le=1_000_000)
    price: float | None = Field(default=None, gt=0)
    tp: float | None = Field(default=None, gt=0)
    sl: float | None = Field(default=None, gt=0)


class BracketIn(BaseModel):
    tp: float | None = Field(default=None, gt=0)
    sl: float | None = Field(default=None, gt=0)


class OrderEditIn(BracketIn):
    price: float | None = Field(default=None, gt=0)
    qty: float | None = Field(default=None, gt=0, le=1_000_000)
    type: Literal["limit", "stop"] | None = None    # a dragged order that crossed the market changes kind


class ResetIn(BaseModel):
    balance: float = Field(gt=0, le=1e12)
    commission: float = Field(default=0, ge=0, le=1e6)


class ClockIn(BaseModel):
    t: float = Field(ge=0)          # replay clock, UTC epoch seconds
    start: bool = False             # a new replay session begins here


def get_papers() -> Iterator[tuple[PaperStore, Store]]:
    papers = PaperStore(db_path())
    store = Store(db_path())
    try:
        yield papers, store
    finally:
        store.close()
        papers.close()


PapersDep = Annotated[tuple[PaperStore, Store], Depends(get_papers)]
OwnerDep = Annotated[str, Depends(owner_of)]   # each user has their own demo accounts


def _bad(error: Exception) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, str(error))


def _price(acc: Account, store: Store, instrument: str, now: float) -> float | None:
    """Current price: replay -> the replay's last price; live -> a fresh tick, else the last bar."""
    if acc.name == "replay":
        return last_close(store, instrument, acc.clock or now)
    tick = hub.last(instrument)
    if tick is not None:
        return tick.mid
    return acc.prices.get(instrument) or last_close(store, instrument, now)


def _market_price(acc: Account, store: Store, instrument: str, now: float) -> float | None:
    if acc.name == "replay":
        return _price(acc, store, instrument, now)
    return live_price(hub.last(instrument), now)


def _now(acc: Account) -> float:
    return acc.clock if acc.name == "replay" else time.time()


def _out(acc: Account, store: Store) -> AccountOut:
    now = time.time()
    prices: dict[str, float] = {}
    for instrument in acc.active_instruments():
        price = _price(acc, store, instrument, now)
        if price is not None:
            prices[instrument] = price
    positions = []
    open_pnl = 0.0
    for p in acc.positions:
        price = prices.get(p.instrument)
        pnl = (price - p.entry) * (1 if p.side == "buy" else -1) * p.qty * lot_size(p.instrument) \
            if price is not None else None
        open_pnl += pnl or 0
        positions.append(PositionOut(**p.__dict__ | {"price": price, "pnl": pnl}))
    return AccountOut(
        name=acc.name, initial=acc.initial, balance=acc.balance, equity=acc.balance + open_pnl, open_pnl=open_pnl,
        commission=acc.commission, clock=acc.clock,
        orders=[OrderOut(**o.__dict__) for o in acc.orders], positions=positions,
        history=[TradeOut(**t.__dict__) for t in reversed(acc.history[-500:])],
        prices=prices, lot_sizes={i: lot_size(i) for i in INSTRUMENTS},
    )


def _catch_up(acc: Account, store: Store) -> None:
    """Live: run what happened since the last engine pass (the engine may not be running)."""
    if acc.name == "live" and acc.active_instruments():
        advance(acc, time.time(), bar_reader(store))


@router.get("/{account}", response_model=AccountOut)
def get_account(papers: PapersDep, owner: OwnerDep, account: AccountPath) -> AccountOut:
    paper, store = papers
    with LOCK:
        acc = paper.load(account, owner)
        _catch_up(acc, store)
        paper.save(acc, owner)
        return _out(acc, store)


class PriceOut(BaseModel):
    instrument: str
    price: float | None        # what the chart shows now (replay: last close before the clock)
    tradable: bool             # a market order can fill now (live: a fresh tick)


@router.get("/{account}/price", response_model=PriceOut)
def get_price(papers: PapersDep, owner: OwnerDep, account: AccountPath, instrument: str) -> PriceOut:
    paper, store = papers
    check_instrument(instrument)
    acc = paper.load(account, owner)
    now = time.time()
    return PriceOut(instrument=instrument, price=_price(acc, store, instrument, now),
                    tradable=_market_price(acc, store, instrument, now) is not None and (
                        acc.name == "live" or bool(acc.clock)))


@router.post("/{account}/orders", response_model=AccountOut)
def new_order(papers: PapersDep, owner: OwnerDep, account: AccountPath, body: OrderIn) -> AccountOut:
    paper, store = papers
    check_instrument(body.instrument)
    with LOCK:
        acc = paper.load(account, owner)
        _catch_up(acc, store)
        now = _now(acc)
        if acc.name == "replay" and not acc.clock:
            raise _bad(PaperError("start a bar replay to trade on the replay account"))
        try:
            place_order(acc, body.instrument, body.side, body.type, body.qty, body.price, body.tp, body.sl, now,
                        _market_price(acc, store, body.instrument, time.time()))
        except PaperError as error:
            raise _bad(error) from error
        paper.save(acc, owner)
        return _out(acc, store)


@router.patch("/{account}/orders/{order_id}", response_model=AccountOut)
def edit_order(papers: PapersDep, owner: OwnerDep, account: AccountPath, order_id: str, body: OrderEditIn) -> AccountOut:
    paper, store = papers
    with LOCK:
        acc = paper.load(account, owner)
        order = next((o for o in acc.orders if o.id == order_id), None)
        if order is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "no such order")
        price = body.price or order.price
        try:
            check_brackets(order.side, price, body.tp, body.sl)
        except PaperError as error:
            raise _bad(error) from error
        order.price = price
        order.qty = body.qty or order.qty
        order.type = body.type or order.type
        order.tp = body.tp
        order.sl = body.sl
        paper.save(acc, owner)
        return _out(acc, store)


@router.delete("/{account}/orders/{order_id}", response_model=AccountOut)
def cancel_order(papers: PapersDep, owner: OwnerDep, account: AccountPath, order_id: str) -> AccountOut:
    paper, store = papers
    with LOCK:
        acc = paper.load(account, owner)
        acc.orders = [o for o in acc.orders if o.id != order_id]
        paper.save(acc, owner)
        return _out(acc, store)


@router.patch("/{account}/positions/{position_id}", response_model=AccountOut)
def edit_position(papers: PapersDep, owner: OwnerDep, account: AccountPath, position_id: str, body: BracketIn) -> AccountOut:
    paper, store = papers
    with LOCK:
        acc = paper.load(account, owner)
        pos = next((p for p in acc.positions if p.id == position_id), None)
        if pos is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "no such position")
        # An open position's brackets are checked against the price now: an SL may trail past the entry.
        now_price = _price(acc, store, pos.instrument, _now(acc))
        try:
            check_brackets(pos.side, now_price if now_price is not None else pos.entry, body.tp, body.sl)
        except PaperError as error:
            raise _bad(error) from error
        pos.tp = body.tp
        pos.sl = body.sl
        if pos.risk_sl is None and body.sl is not None:
            pos.risk_sl = body.sl   # the first SL set defines 1R
        paper.save(acc, owner)
        return _out(acc, store)


@router.post("/{account}/positions/{position_id}/close", response_model=AccountOut)
def close(papers: PapersDep, owner: OwnerDep, account: AccountPath, position_id: str) -> AccountOut:
    paper, store = papers
    with LOCK:
        acc = paper.load(account, owner)
        _catch_up(acc, store)
        pos = next((p for p in acc.positions if p.id == position_id), None)
        if pos is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "no such position (already closed?)")
        price = _market_price(acc, store, pos.instrument, time.time())
        if price is None:
            raise _bad(PaperError("no current price for this instrument (market closed)"))
        close_position(acc, pos, price, _now(acc), "manual")
        paper.save(acc, owner)
        return _out(acc, store)


@router.post("/{account}/reset", response_model=AccountOut)
def reset_account(papers: PapersDep, owner: OwnerDep, account: AccountPath, body: ResetIn) -> AccountOut:
    paper, store = papers
    with LOCK:
        acc = paper.load(account, owner)
        clock = acc.clock
        reset(acc, body.balance, body.commission)
        acc.clock = clock if acc.name == "replay" else 0
        paper.save(acc, owner)
        return _out(acc, store)


@router.post("/replay/clock", response_model=AccountOut)
def replay_clock(papers: PapersDep, owner: OwnerDep, body: ClockIn) -> AccountOut:
    """The bar replay moved to `t` (start: a new session from `t`). Orders fill from M1 bars."""
    paper, store = papers
    with LOCK:
        acc = paper.load("replay", owner)
        if body.start or body.t < acc.clock:
            start_replay(acc, body.t, {})
        else:
            advance(acc, body.t, bar_reader(store))
            acc.clock = body.t
            for instrument in acc.active_instruments():
                close_now = last_close(store, instrument, body.t)
                if close_now is not None:
                    acc.prices[instrument] = close_now
        paper.save(acc, owner)
        return _out(acc, store)
