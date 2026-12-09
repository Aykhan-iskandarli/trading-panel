"""SMT-F (SMT-Fill) — "last-version zen indicator.pine" f_processSmtTF (lines 700-889) and its call
(line 1542). Ported bar by bar on the chart timeframe, the way Pine runs it.

Per chart bar, with the SMT-F timeframe's values as request.security gives them (h/l/c of the
current bar, [1] and [3]; for each partner the same on its own series):

1. Detection. Bullish gap if low[1] > high[3]; a partner "has the gap" if its low[1] > high[3].
   Stored when at least one enabled partner has it (or smtNoFvgAsDiv), once per (time[3], side).
   Box: from time[3], between high[3] and low[1] (bearish: low[3] and high[1]).
2. Keep at most maxGaps (50); the oldest goes first.
3. For every gap: "traded" flags — bullish: low < top / low < bottom; bearish: high > bottom /
   high > top — for the main and, on each partner's own gap, for the partner.
   close beyond the far edge (bull: close < bottom, bear: close > top) -> the gap is deleted.
   Otherwise: touching (low <= top and high >= bottom) moves last_touch to this bar.
   Partner X diverges when main and X disagree on a traded flag (for the partner's own gap), or,
   with smtNoFvgAsDiv, when X had no gap and the main gap was touched.
   Any divergence -> the box is shown (right edge = last_touch + boxExtBars bars), label
   "SMT-F <tf>: <names>"; no divergence -> the box is hidden (it can come back).

Each shown stretch of a box is one IndicatorObject: created_at = close of the bar where it
appeared, removed_at = close of the bar where it was hidden / deleted (None if still shown).

Which bars run (Pine): only the last min(calc_bars_count=2000, smtLookbackDays=90 days) chart
bars before `end`, and nothing on charts below 15m (smtHideSub15). State starts empty there, so
results depend on `end` exactly like TradingView depends on its last bar.

The bar still forming at `end` is used too (common.with_forming), as Pine does on its realtime
bar: a live candle trading into a gap can show a box that may vanish again before the close.
Objects of that bar get created_at / removed_at = `end`.
"""
from dataclasses import dataclass, field

from market.instruments import calendar_of
from market.store import Store
from market.timeframes import TF_SECONDS, tf_seconds

from .common import PINE_PERIOD, Series, join_names, load_bars, pine_partners, with_forming
from .registry import IndicatorObject, IndicatorRequest

MAX_GAPS = 50
BOX_EXT_BARS = 10
LOOKBACK_DAYS = 90
CALC_BARS = 2000
MIN_CHART_SECONDS = 900  # smtHideSub15


@dataclass
class _Gap:
    idx: int                         # time[3]: open of the first candle of the pattern
    side: str                        # "bull" | "bear"
    h: float                         # box top
    l: float                         # box bottom
    ph: list[float | None]           # partner gap top per partner (None: partner had no gap)
    pl: list[float | None]
    h_traded: bool = False
    l_traded: bool = False
    ph_traded: list[bool] = field(default_factory=list)
    pl_traded: list[bool] = field(default_factory=list)
    touched: bool = False
    last_touch: int | None = None
    shown: IndicatorObject | None = None     # current visible stretch (None: hidden)


def _vals(series: Series, chart_end: int) -> tuple | None:
    """(h, l, c, h1, l1, h3, l3, t3) of the series at a chart bar, or None (na) without 4 bars."""
    j = series.index_at(chart_end)
    if j < 3:
        return None
    b0, b1, b3 = series.bars[j], series.bars[j - 1], series.bars[j - 3]
    return b0.high, b0.low, b0.close, b1.high, b1.low, b3.high, b3.low, b3.time


def compute_smt_fill(store: Store, req: IndicatorRequest) -> list[IndicatorObject]:
    """Pine smtFillTF, plus smtFillTF2 at the same time when "İkinci timeframe-i də göstər" is on."""
    out = _compute(store, req, str(req.params.get("smtf_tf", "chart")))
    if bool(req.params.get("smtf_tf2_on", False)):
        tf2 = str(req.params.get("smtf_tf2", "H4"))
        if tf2 != str(req.params.get("smtf_tf", "chart")):
            out += _compute(store, req, tf2)
    return out


def _compute(store: Store, req: IndicatorRequest, smt_tf_choice: str) -> list[IndicatorObject]:
    params = req.params
    chart_tf = req.tf
    if bool(params.get("smtf_hide_sub15", True)) and tf_seconds(chart_tf) < MIN_CHART_SECONDS:
        return []
    smt_tf = smt_tf_choice
    if smt_tf == "chart":
        smt_tf = chart_tf
    if smt_tf not in TF_SECONDS:
        raise ValueError(f"smtf_tf: unknown timeframe {smt_tf!r}")
    no_fvg_as_div = bool(params.get("smtf_no_fvg_as_div", False))
    lookback_days = int(params.get("smtf_lookback_days", LOOKBACK_DAYS))
    calc_bars = int(params.get("smtf_calc_bars", CALC_BARS))
    max_gaps = int(params.get("smtf_max_gaps", MAX_GAPS))
    box_ext = int(params.get("smtf_box_ext_bars", BOX_EXT_BARS))

    # Pine runs only the last N chart bars (bar-count based, like msSinceLastBar).
    chart_sec = tf_seconds(chart_tf)
    run_bars = min(calc_bars, lookback_days * 86400 // chart_sec + 1)
    approx_from = req.end - (run_bars + 10) * chart_sec * 3   # generous: weekends have no bars
    chart_bars = with_forming(store, req.instrument, chart_tf,
                              load_bars(store, req.instrument, chart_tf, approx_from, req.end), req.end)[-run_bars:]
    if not chart_bars:
        return []
    smt_sec = tf_seconds(smt_tf)
    data_from = chart_bars[0].time - 20 * smt_sec - 7 * 86400   # history for [1] and [3]
    def series(instrument: str) -> Series:
        closed = load_bars(store, instrument, smt_tf, data_from, req.end)
        return Series(smt_tf, with_forming(store, instrument, smt_tf, closed, req.end), calendar_of(instrument))

    main = series(req.instrument)
    partners = [(p, series(p.instrument))
                for p in pine_partners(req.instrument) if p.instrument in req.partners]
    if not partners:
        return []

    chart_series = Series(chart_tf, chart_bars, calendar_of(req.instrument))
    tf_tag = " " + (PINE_PERIOD.get(chart_tf, chart_tf) if smt_tf_choice == "chart" else _htf_name(smt_tf))
    if not bool(params.get("smtf_show_tf_tag", True)):   # Pine smtShowTFTag
        tf_tag = ""
    n = len(partners)
    gaps: list[_Gap] = []
    out: list[IndicatorObject] = []

    def hide(gap: _Gap, at: int) -> None:
        if gap.shown is not None:
            out.append(_with(gap.shown, removed_at=at))
            gap.shown = None

    for i, bar in enumerate(chart_bars):
        bar_end = chart_series.ends[i]
        stamp = min(bar_end, req.end)   # the forming bar's objects: known as of `end`
        m = _vals(main, bar_end)
        if m is None:
            continue
        mh, ml, mc, mh1, ml1, mh3, ml3, mt3 = m
        pv = [_vals(s, bar_end) for _, s in partners]

        # 1. detection
        if ml1 > mh3:
            fvg = [v is not None and v[4] > v[5] for v in pv]              # a_l1 > a_h3
            if (any(fvg) or no_fvg_as_div) and not _exists(gaps, mt3, "bull"):
                gaps.append(_new_gap(mt3, "bull", ml1, mh3,
                                     [v[4] if f else None for v, f in zip(pv, fvg)],
                                     [v[5] if f else None for v, f in zip(pv, fvg)], n))
        if mh1 < ml3:
            fvg = [v is not None and v[3] < v[6] for v in pv]              # a_h1 < a_l3
            if (any(fvg) or no_fvg_as_div) and not _exists(gaps, mt3, "bear"):
                gaps.append(_new_gap(mt3, "bear", ml3, mh1,
                                     [v[6] if f else None for v, f in zip(pv, fvg)],
                                     [v[3] if f else None for v, f in zip(pv, fvg)], n))

        # 2. cap
        while len(gaps) > max_gaps:
            hide(gaps.pop(0), stamp)

        # 3. update
        kept: list[_Gap] = []
        for g in gaps:
            if g.side == "bull":
                g.h_traded = g.h_traded or ml < g.h
                g.l_traded = g.l_traded or ml < g.l
                for k, v in enumerate(pv):
                    low = v[1] if v is not None else None
                    g.ph_traded[k] = g.ph_traded[k] or (g.ph[k] is not None and low is not None and low < g.ph[k])
                    g.pl_traded[k] = g.pl_traded[k] or (g.pl[k] is not None and low is not None and low < g.pl[k])
                closed = mc < g.l
            else:
                g.h_traded = g.h_traded or mh > g.h
                g.l_traded = g.l_traded or mh > g.l
                for k, v in enumerate(pv):
                    high = v[0] if v is not None else None
                    g.ph_traded[k] = g.ph_traded[k] or (g.ph[k] is not None and high is not None and high > g.ph[k])
                    g.pl_traded[k] = g.pl_traded[k] or (g.pl[k] is not None and high is not None and high > g.pl[k])
                closed = mc > g.h

            if closed:
                hide(g, stamp)
                continue
            kept.append(g)

            if ml <= g.h and mh >= g.l:
                g.last_touch = bar.time
                g.touched = True

            names, instruments = [], []
            for k, (partner, _) in enumerate(partners):
                no_fvg = no_fvg_as_div and g.ph[k] is None and g.touched
                div = no_fvg or (g.ph[k] is not None and g.h_traded != g.ph_traded[k]) \
                    or (g.pl[k] is not None and g.l_traded != g.pl_traded[k])
                if div:
                    names.append(partner.name + (" (FVG yox)" if no_fvg else ""))
                    instruments.append(partner.instrument)

            if names:
                right = (g.last_touch if g.last_touch is not None else g.idx) + box_ext * smt_sec
                text = f"SMT-F{tf_tag}: {join_names(names)}"
                if g.shown is None:
                    g.shown = IndicatorObject(
                        module="smt_fill", type="box", side=g.side, time_start=g.idx, time_end=right,
                        price_top=g.h, price_bottom=g.l, price=(g.h + g.l) / 2, text=text, tooltip=text,
                        partners=tuple(instruments), created_at=stamp)
                else:
                    g.shown = _with(g.shown, time_end=right, text=text, tooltip=text, partners=tuple(instruments))
            else:
                hide(g, stamp)
        gaps = kept

    for g in gaps:
        if g.shown is not None:
            out.append(g.shown)
    out.sort(key=lambda o: (o.created_at, o.time_start))
    return [o for o in out if o.time_end is None or o.time_end > req.start]


def _new_gap(idx: int, side: str, h: float, l: float, ph: list, pl: list, n: int) -> _Gap:
    return _Gap(idx=idx, side=side, h=h, l=l, ph=ph, pl=pl, ph_traded=[False] * n, pl_traded=[False] * n)


def _exists(gaps: list[_Gap], idx: int, side: str) -> bool:
    return any(g.idx == idx and g.side == side for g in gaps)


def _with(obj: IndicatorObject, **changes: object) -> IndicatorObject:
    from dataclasses import replace
    return replace(obj, **changes)  # type: ignore[arg-type]


def _htf_name(tf: str) -> str:
    # Pine smtFillTF option names
    return {"M1": "1m", "M3": "3m", "M5": "5m", "M15": "15m", "M30": "30m",
            "H1": "1H", "H2": "2H", "H4": "4H", "D": "1D"}.get(tf, tf)
