"""Indicator module registry and the output object every module returns.

Every object carries when it became known (`created_at`) and, for drawings Pine deletes later
(an SMT-F box once its gap fills, a live SSMT mark that disappears), when it was removed
(`removed_at`). So the state "as of time T" is: created_at <= T and (removed_at is None or
removed_at > T). That is what replay mode will need; no module may use data after created_at.
"""
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Literal

from market.store import Store

ObjectType = Literal["marker", "box", "line", "label", "candle"]
Side = Literal["bull", "bear"]


@dataclass(frozen=True)
class IndicatorObject:
    module: str
    type: ObjectType
    time_start: int                  # UTC epoch seconds (bar open time it is anchored to)
    created_at: int                  # first bar close at which Pine would have drawn it
    time_end: int | None = None
    price: float | None = None
    price_top: float | None = None
    price_bottom: float | None = None
    side: Side | None = None
    text: str | None = None
    tooltip: str | None = None
    partners: tuple[str, ...] = field(default_factory=tuple)  # partner instruments that caused it
    removed_at: int | None = None
    anchor_time: int | None = None   # bar of the REQUESTED chart timeframe to pin a marker to
    price_end: float | None = None   # type "line": the line runs (time_start, price) -> (time_end, price_end)
    dashed: bool = False             # type "line": Pine line.style_dashed
    # Drawn right of the chart's last bar, like Pine's `bar_index + offset` (HTF overlay): the
    # x position in bars after the last bar; a "line" runs from `slot` to `slot_end`.
    # type "candle": price = open, price_top = high, price_bottom = low, price_end = close.
    slot: float | None = None
    slot_end: float | None = None


@dataclass(frozen=True)
class IndicatorRequest:
    instrument: str
    tf: str
    start: int
    end: int
    partners: tuple[str, ...]        # enabled partner instruments (default: all of the main's)
    params: dict[str, object] = field(default_factory=dict)


ModuleFn = Callable[[Store, IndicatorRequest], list[IndicatorObject]]

# name -> compute function. Filled in Phase 4 (order: sd, smt_fill, ssmt, then the rest).
MODULES: dict[str, ModuleFn] = {}
