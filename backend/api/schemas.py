"""Response models. Times are UTC epoch seconds (bar open time); the frontend formats them."""
from typing import Literal

from pydantic import BaseModel


class PartnerOut(BaseModel):
    instrument: str
    name: str


class SeriesRangeOut(BaseModel):
    tf: str
    bars: int
    first: int | None
    last: int | None
    synced_from: int | None
    synced_to: int | None


class InstrumentOut(BaseModel):
    id: str
    label: str
    kind: Literal["metal", "index", "forex", "crypto", "futures"]
    source: Literal["oanda", "binance", "databento"]
    live: bool                     # has a live feed (Databento futures: history only)
    tv_symbol: str
    is_main: bool
    partners: list[PartnerOut]
    timeframes: list[str]          # timeframes that can be served now (native or resampled)
    series: list[SeriesRangeOut]   # what is stored (OANDA's own candles)


class QuoteOut(BaseModel):
    instrument: str
    price: float | None          # None: nothing synced yet
    prev_close: float | None     # close of the previous trading day
    change_pct: float | None
    time: int | None


class InstrumentsOut(BaseModel):
    timeframes: list[str]          # every timeframe the API knows
    instruments: list[InstrumentOut]


class CandleOut(BaseModel):
    time: int
    open: float
    high: float
    low: float
    close: float
    volume: int
    complete: bool


class CandlesOut(BaseModel):
    instrument: str
    tf: str
    price: Literal["M", "B", "A"]
    source: str                    # "oanda:H1" or "resampled:M1"
    has_more: bool                 # ask again with to=<first bar time> for older bars
    bars: list[CandleOut]


class IndicatorObjectOut(BaseModel):
    module: str
    type: Literal["marker", "box", "line", "label", "candle"]
    time_start: int
    created_at: int
    time_end: int | None
    price: float | None
    price_top: float | None
    price_bottom: float | None
    side: Literal["bull", "bear"] | None
    text: str | None
    tooltip: str | None
    partners: list[str]
    removed_at: int | None
    anchor_time: int | None
    price_end: float | None
    dashed: bool
    slot: float | None
    slot_end: float | None


class IndicatorsOut(BaseModel):
    instrument: str
    tf: str
    available_modules: list[str]
    modules: list[str]
    partners: list[str]
    objects: list[IndicatorObjectOut]
