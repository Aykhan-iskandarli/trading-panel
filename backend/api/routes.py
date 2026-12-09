"""GET /api/instruments, /api/candles, /api/indicators."""
import json
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

import indicators.modules  # noqa: F401  (registers the ported modules)
from indicators.registry import MODULES, IndicatorRequest
from market.instruments import INSTRUMENTS, MAIN_INSTRUMENTS, PARTNERS
from market.live import hub
from market.quotes import all_quotes
from market.series import NoDataError, get_bars, servable_timeframes
from market.timeframes import TF_SECONDS

from .access import require_vip, vip_of
from .deps import StoreDep, bad_request, check_instrument, check_range, check_tf
from .schemas import (
    CandleOut,
    CandlesOut,
    IndicatorObjectOut,
    IndicatorsOut,
    InstrumentOut,
    InstrumentsOut,
    QuoteOut,
    PartnerOut,
    SeriesRangeOut,
)

router = APIRouter(prefix="/api")

MAX_LIMIT = 5000


# CME futures (MGC1!, SIL1!, MHG1!) stay off the charts until their Databento history is downloaded.
SHOW_FUTURES = False


@router.get("/instruments", response_model=InstrumentsOut)
def instruments(store: StoreDep, request: Request, price: Literal["M", "B", "A"] = "M") -> InstrumentsOut:
    stored = [s for s in store.series() if s.price == price]
    vip = vip_of(request)      # the SMT partner lists are a Mentorship (VIP) perk
    return InstrumentsOut(
        timeframes=list(TF_SECONDS),
        instruments=[
            InstrumentOut(
                id=i.id, label=i.label, kind=i.kind, source=i.source, live=i.live, tv_symbol=i.tv_symbol, is_main=i.id in MAIN_INSTRUMENTS,
                partners=[PartnerOut(instrument=p.instrument, name=p.name) for p in PARTNERS.get(i.id, ())] if vip else [],
                timeframes=servable_timeframes(store, i.id, price),
                series=[SeriesRangeOut(tf=s.tf, bars=s.count, first=s.first, last=s.last,
                                       synced_from=s.coverage_start, synced_to=s.coverage_end)
                        for s in stored if s.instrument == i.id],
            )
            for i in INSTRUMENTS.values()
            if i.kind != "futures" or SHOW_FUTURES
        ],
    )


@router.get("/quotes", response_model=list[QuoteOut])
def quotes(store: StoreDep) -> list[QuoteOut]:
    """Last price and the day's change of every instrument (the symbol list polls this)."""
    return [QuoteOut(instrument=q.instrument, price=q.price, prev_close=q.prev_close, time=q.time,
                     change_pct=q.change_pct) for q in all_quotes(store, hub.last)]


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


@router.get("/indicators", response_model=IndicatorsOut, dependencies=[Depends(require_vip)])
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
    settings: Annotated[str | None, Query(description="JSON object of further module inputs (see SETTINGS)")] = None,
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
                "ssmt_mode": ssmt_mode, "ssmt_session": ssmt_session, "ssmt_symmetric": ssmt_symmetric,
                **_settings(settings)},
    )
    objects = [obj for name in wanted for obj in MODULES[name](store, request)]
    return IndicatorsOut(
        instrument=instrument, tf=tf, available_modules=list(MODULES), modules=wanted, partners=chosen,
        objects=[IndicatorObjectOut(
            module=o.module, type=o.type, time_start=o.time_start, created_at=o.created_at, time_end=o.time_end,
            price=o.price, price_top=o.price_top, price_bottom=o.price_bottom, side=o.side, text=o.text,
            tooltip=o.tooltip, partners=list(o.partners), removed_at=o.removed_at, anchor_time=o.anchor_time,
            price_end=o.price_end, dashed=o.dashed, slot=o.slot, slot_end=o.slot_end)
            for o in objects],
    )


# Module inputs the settings dialog can change: name -> (type, min, max) or a set of allowed values.
_TF_CHOICES = frozenset(TF_SECONDS) | {"chart"}
SETTINGS: dict[str, tuple | frozenset] = {
    # SD — Core HTF overlay
    "sd_tf": _TF_CHOICES, "sd_num_candles": (int, 1, 10), "sd_start_offset": (int, 0, 300),
    "sd_spacing": (int, 1, 30), "sd_candle_width": (int, 1, 10), "sd_show_cur": (bool,),
    "sd_tp_line": (bool,), "sd_tp_bars": (int, 1, 200),
    "sd_extra1_on": (bool,), "sd_extra1_tf": _TF_CHOICES, "sd_extra2_on": (bool,), "sd_extra2_tf": _TF_CHOICES,
    # SMT-Fill
    "smtf_tf": _TF_CHOICES, "smtf_no_fvg_as_div": (bool,), "smtf_hide_sub15": (bool,),
    "smtf_max_gaps": (int, 1, 200), "smtf_box_ext_bars": (int, 0, 50), "smtf_lookback_days": (int, 1, 365),
    "smtf_show_tf_tag": (bool,), "smtf_tf2_on": (bool,), "smtf_tf2": frozenset(TF_SECONDS),
    # SSMT
    "ssmt_mode": frozenset({"90m", "daily"}), "ssmt_session": frozenset({"all", "asia", "london", "ny_am", "ny_pm"}),
    "ssmt_symmetric": (bool,), "ssmt_max_marks": (int, 5, 100), "ssmt_lookback_bars": (int, 100, 2000),
    # SMT (Swing)
    "smt_len": (int, 2, 20), "smt_min_dist": (int, 1, 100), "smt_max_dist_l": (int, 2, 200),
    "smt_max_dist_h": (int, 2, 200), "smt_tol_pct": (float, 0, 10), "smt_symmetric": (bool,),
}


def _settings(raw: str | None) -> dict:
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except ValueError:
        raise bad_request("settings: not valid JSON") from None
    if not isinstance(data, dict):
        raise bad_request("settings: expected a JSON object")
    out = {}
    for key, value in data.items():
        rule = SETTINGS.get(key)
        if rule is None:
            raise bad_request(f"settings: unknown key {key!r}")
        if isinstance(rule, frozenset):
            if value not in rule:
                raise bad_request(f"settings.{key}: {value!r} is not one of {sorted(rule)}")
        elif rule[0] is bool:
            if not isinstance(value, bool):
                raise bad_request(f"settings.{key}: expected true or false")
        else:
            kind, low, high = rule
            if isinstance(value, bool) or not isinstance(value, (int, float)) or (kind is int and value != int(value)):
                raise bad_request(f"settings.{key}: expected a number")
            if not low <= value <= high:
                raise bad_request(f"settings.{key}: must be between {low} and {high}")
            value = kind(value)
        out[key] = value
    return out
