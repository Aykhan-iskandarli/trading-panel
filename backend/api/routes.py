"""GET /api/instruments, /api/candles, /api/indicators."""
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status

import indicators.modules  # noqa: F401  (registers the ported modules)
from indicators.registry import MODULES, IndicatorRequest
from market.instruments import INSTRUMENTS, MAIN_INSTRUMENTS, PARTNERS
from market.series import NoDataError, get_bars, servable_timeframes
from market.timeframes import TF_SECONDS

from .deps import StoreDep, bad_request, check_instrument, check_range, check_tf
from .schemas import (
    CandleOut,
    CandlesOut,
    IndicatorObjectOut,
    IndicatorsOut,
    InstrumentOut,
    InstrumentsOut,
    PartnerOut,
    SeriesRangeOut,
)

router = APIRouter(prefix="/api")

MAX_LIMIT = 5000


@router.get("/instruments", response_model=InstrumentsOut)
def instruments(store: StoreDep, price: Literal["M", "B", "A"] = "M") -> InstrumentsOut:
    stored = [s for s in store.series() if s.price == price]
    return InstrumentsOut(
        timeframes=list(TF_SECONDS),
        instruments=[
            InstrumentOut(
                id=i.id, label=i.label, kind=i.kind, tv_symbol=i.tv_symbol, is_main=i.id in MAIN_INSTRUMENTS,
                partners=[PartnerOut(instrument=p.instrument, name=p.name) for p in PARTNERS.get(i.id, ())],
                timeframes=servable_timeframes(store, i.id, price),
                series=[SeriesRangeOut(tf=s.tf, bars=s.count, first=s.first, last=s.last,
                                       synced_from=s.coverage_start, synced_to=s.coverage_end)
                        for s in stored if s.instrument == i.id],
            )
            for i in INSTRUMENTS.values()
        ],
    )


@router.get("/candles", response_model=CandlesOut)
def candles(
    store: StoreDep,
    instrument: str,
    tf: str,
    start: Annotated[int | None, Query(alias="from", ge=0, description="UTC epoch seconds, inclusive")] = None,
    end: Annotated[int | None, Query(alias="to", ge=0, description="UTC epoch seconds, exclusive")] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_LIMIT)] = 1000,
    price: Literal["M", "B", "A"] = "M",
) -> CandlesOut:
    """Without `from`: the last `limit` bars before `to` (or now). To load older history while
    scrolling left, call again with to=<time of the oldest bar you have>."""
    check_instrument(instrument)
    check_tf(tf)
    check_range(start, end)
    try:
        result = get_bars(store, instrument, tf, price, start=start, end=end, limit=limit)
    except NoDataError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    src = result.source
    return CandlesOut(
        instrument=instrument, tf=tf, price=price,
        source=f"oanda:{src.tf}" if src.native else f"resampled:{src.tf}",
        has_more=result.has_more,
        bars=[CandleOut(time=b.time, open=b.open, high=b.high, low=b.low, close=b.close, volume=b.volume,
                        complete=b.complete) for b in result.bars],
    )


def _csv(value: str | None) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()] if value else []


@router.get("/indicators", response_model=IndicatorsOut)
def indicators(
    store: StoreDep,
    instrument: str,
    tf: str,
    start: Annotated[int, Query(alias="from", ge=0, description="UTC epoch seconds, inclusive")],
    end: Annotated[int, Query(alias="to", ge=0, description="UTC epoch seconds, exclusive")],
    modules: Annotated[str | None, Query(description="comma-separated module names; empty = none")] = None,
    partners: Annotated[str | None, Query(description="comma-separated partner instruments; empty = all, 'none' = none")] = None,
    sd_tf: Annotated[str, Query(description="SD: HTF timeframe, or 'chart' (Pine default 4H)")] = "H4",
    smtf_tf: Annotated[str, Query(description="SMT-F: timeframe, or 'chart' (Pine default 'Cari qrafik')")] = "chart",
    smtf_no_fvg_as_div: Annotated[bool, Query(description="SMT-F: partner without the gap also counts (Pine default off)")] = False,
    ssmt_mode: Annotated[Literal["90m", "daily"], Query(description="SSMT cycle (Pine default '90 Dəqiqə')")] = "90m",
    ssmt_session: Annotated[Literal["all", "asia", "london", "ny_am", "ny_pm"],
                            Query(description="SSMT session filter, 90m mode only (Pine default 'Hamısı')")] = "all",
    ssmt_symmetric: Annotated[bool, Query(description="SSMT: symmetric mode (Pine default off)")] = False,
) -> IndicatorsOut:
    check_instrument(instrument)
    check_tf(tf)
    check_range(start, end)
    if instrument not in PARTNERS:
        raise bad_request(f"{instrument} has no partner set, indicators need one")

    wanted = _csv(modules)
    unknown = [m for m in wanted if m not in MODULES]
    if unknown:
        available = ", ".join(MODULES) or "none yet"
        raise bad_request(f"unknown or not yet ported module(s): {', '.join(unknown)}; available: {available}")

    own_partners = [p.instrument for p in PARTNERS[instrument]]
    chosen = [] if partners == "none" else (_csv(partners) or own_partners)
    stray = [p for p in chosen if p not in own_partners]
    if stray:
        raise bad_request(f"not a partner of {instrument}: {', '.join(stray)}; partners: {', '.join(own_partners)}")
    for name, value in (("sd_tf", sd_tf), ("smtf_tf", smtf_tf)):
        if value != "chart" and value not in TF_SECONDS:
            raise bad_request(f"{name}: unknown timeframe {value!r}")

    request = IndicatorRequest(
        instrument=instrument, tf=tf, start=start, end=end, partners=tuple(chosen),
        params={"sd_tf": sd_tf, "smtf_tf": smtf_tf, "smtf_no_fvg_as_div": smtf_no_fvg_as_div,
                "ssmt_mode": ssmt_mode, "ssmt_session": ssmt_session, "ssmt_symmetric": ssmt_symmetric},
    )
    objects = [obj for name in wanted for obj in MODULES[name](store, request)]
    return IndicatorsOut(
        instrument=instrument, tf=tf, available_modules=list(MODULES), modules=wanted, partners=chosen,
        objects=[IndicatorObjectOut(
            module=o.module, type=o.type, time_start=o.time_start, created_at=o.created_at, time_end=o.time_end,
            price=o.price, price_top=o.price_top, price_bottom=o.price_bottom, side=o.side, text=o.text,
            tooltip=o.tooltip, partners=list(o.partners), removed_at=o.removed_at, anchor_time=o.anchor_time,
            price_end=o.price_end, dashed=o.dashed)
            for o in objects],
    )
