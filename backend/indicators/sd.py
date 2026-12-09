"""SD — the Core HTF overlay ("zen-indicator.pine", f_drawHtfGroup) and "Cari qrafik SD".

What the chart shows (`compute_sd`, module "sd"), as on TradingView:
- The last NUM_CANDLES HTF candles (the forming one included) drawn as small synthetic candles
  right of the chart's last bar (Pine: bar_index + startOffset + k * spacing), each with its time,
  the TF tag above the group's high, its SD dot and, for 4H, the dashed 0.5 (first TP) line.
- "Cari qrafik SD": the same SD test on the chart's own last two bars only (Pine showCurSD; only
  on 15m and above, curSdTfOk), so the history is not covered with dots.
The forming candle is built from the stored closed M1 bars up to the request's end, the way Pine's
f_liveHtf builds it from the chart's bars.

`compute_sd_history` below is the older port that marks every closed HTF candle over the whole
range; the parity check compares it with TradingView exports.

History version notes — the Core HTF overlay's SD dots ("last-version zen indicator.pine", f_drawHtfGroup, lines 563-594).

Pine, for each HTF candle k against the candle before it (prev):
    nhi = high[k] > high[prev]          nlo = low[k] < low[prev]
    pXhi = partnerX.high[k] > partnerX.high[prev]   (same for lows)
    bearish SD (red dot above the high)  = nhi and (not p1hi or not p2hi or not p3hi)
    bullish SD (green dot below the low) = nlo and (not p1lo or not p2lo or not p3lo)
    tooltip = "<HTF label> SD — " + names of the partners that did not confirm, joined by "+"
pair3 only exists for the gold group (valid3).

Differences from the Pine drawing, on purpose:
- Pine draws only the last `numCandles` (4) HTF candles, as synthetic candles right of the chart.
  Here every closed HTF candle in the requested range gets its SD, pinned to the bar of the
  requested chart timeframe where that high / low was made (`anchor_time`).
- Only CLOSED HTF candles: `created_at` = the candle's close. Pine also marks the forming candle
  live (it can appear and vanish before the close); that is not reproduced yet.
- Partner candle k = the partner's last candle closed by main candle k's close (request.security
  semantics). Pine aligns the arrays by position as of the chart's last bar; the two only differ
  if a partner is missing an HTF candle the main has.
- If an enabled partner has no candle there (no data), the candle is skipped: Pine draws nothing
  when a partner's arrays are na (arraysOk).
"""
from bisect import bisect_left, bisect_right
from dataclasses import dataclass

from market.instruments import calendar_of
from market.resample import bucket_end
from market.store import Store
from market.timeframes import TF_SECONDS, tf_seconds

from .common import PINE_HTF_LABEL, Series, join_names, load_bars, pine_partners, with_forming
from .registry import IndicatorObject, IndicatorRequest

DEFAULT_TF = "H4"  # Pine: htfChoice default "4H"
WARMUP_SECONDS = 14 * 86400

# Pine Core HTF overlay inputs (defaults): numCandles, startOffset, spacing, candleWidth / 2, tpLineBars.
NUM_CANDLES = 4
START_OFFSET = 25
SPACING = 4
CANDLE_HALF_WIDTH = 1
TP_LINE_BARS = 8
SD_OFFSET_SHARE = 0.12      # groupLblOff = (groupHigh - groupLow) * 0.12
CUR_SD_BARS = 2             # "Cari qrafik SD": last two bars only
CUR_SD_MIN_SECONDS = 900    # curSdTfOk: chart timeframe 15m and above (ZEN v3)
DAY = 86400
SAFE_RES_RATIO = 200       # Pine f_safeRes15
EXTRA_DEFAULT_TF = {"sd_extra1": "H1", "sd_extra2": "M15"}   # Pine htfExtra1Choice / htfExtra2Choice


@dataclass(frozen=True)
class _Candle:
    time: int
    open: float
    high: float
    low: float
    close: float


def compute_sd(store: Store, req: IndicatorRequest) -> list[IndicatorObject]:
    cfg = _Config.from_params(req.params)
    partners = [p for p in pine_partners(req.instrument) if p.instrument in req.partners]
    if not partners:
        return []
    # Pine: the main group at startOffset, the extra overlays #2 / #3 to its right, one group span
    # (numCandles * spacing) plus a spacing * 3 gap apart.
    step = cfg.num_candles * cfg.spacing + cfg.spacing * 3
    groups = [(_group_tf(str(req.params.get("sd_tf", DEFAULT_TF)), req.tf), cfg.start_offset)]
    for n, key in ((1, "sd_extra1"), (2, "sd_extra2")):
        if bool(req.params.get(f"{key}_on", False)):
            groups.append((_group_tf(str(req.params.get(f"{key}_tf", EXTRA_DEFAULT_TF[key])), req.tf),
                           cfg.start_offset + n * step))
    out: list[IndicatorObject] = []
    for tf, offset in groups:
        out += _overlay(store, req, tf, partners, offset, cfg)
    if cfg.show_cur:
        out += _current_sd(store, req, partners)
    return out


def _group_tf(tf: str, chart_tf: str) -> str:
    if tf == "chart":
        tf = chart_tf
    if tf not in TF_SECONDS:
        raise ValueError(f"sd: unknown timeframe {tf!r}")
    if tf_seconds(chart_tf) / tf_seconds(tf) > SAFE_RES_RATIO:
        tf = chart_tf   # Pine f_safeRes15: only an extreme mismatch falls back to the chart's timeframe
    return tf


@dataclass(frozen=True)
class _Config:
    num_candles: int = NUM_CANDLES
    start_offset: int = START_OFFSET
    spacing: int = SPACING
    candle_half_width: float = CANDLE_HALF_WIDTH
    show_cur: bool = True
    tp_line: bool = True
    tp_bars: int = TP_LINE_BARS

    @classmethod
    def from_params(cls, params) -> "_Config":
        return cls(
            num_candles=int(params.get("sd_num_candles", NUM_CANDLES)),
            start_offset=int(params.get("sd_start_offset", START_OFFSET)),
            spacing=int(params.get("sd_spacing", SPACING)),
            candle_half_width=int(params.get("sd_candle_width", CANDLE_HALF_WIDTH * 2)) / 2,
            show_cur=bool(params.get("sd_show_cur", True)),
            tp_line=bool(params.get("sd_tp_line", True)),
            tp_bars=int(params.get("sd_tp_bars", TP_LINE_BARS)),
        )


def _candles(store: Store, instrument: str, tf: str, end: int, count: int) -> list[_Candle]:
    """The last `count` candles before `end`: closed ones, then the one still forming at `end`."""
    lookback = count * tf_seconds(tf) * 3 + 4 * DAY
    bars = with_forming(store, instrument, tf, load_bars(store, instrument, tf, end - lookback, end), end)
    return [_Candle(b.time, b.open, b.high, b.low, b.close) for b in bars[-count:]]


def _moves(cur: _Candle, partner: list[_Candle]) -> tuple[bool, bool] | None:
    """Did the partner make a new high / low on cur's candle? None: no partner data there.
    request.security with gaps_off repeats the last candle when the partner has none at cur's
    time: no new high, no new low."""
    times = [c.time for c in partner]
    j = bisect_right(times, cur.time) - 1
    if j < 1:
        return None
    if partner[j].time != cur.time:
        return False, False
    return partner[j].high > partner[j - 1].high, partner[j].low < partner[j - 1].low


def _sd_sides(cur: _Candle, prev: _Candle, partners, series) -> list[tuple[str, list]] | None:
    """[(side, partners that did not confirm)] for the SD dots of cur; None if a partner lacks data."""
    moves = []
    for partner, candles in zip(partners, series):
        m = _moves(cur, candles)
        if m is None:
            return None
        moves.append((partner, *m))
    out = []
    for side, made_new in (("bear", cur.high > prev.high), ("bull", cur.low < prev.low)):
        if made_new:
            failed = [p for p, hi, lo in moves if not (hi if side == "bear" else lo)]
            if failed:
                out.append((side, failed))
    return out


def _overlay(store: Store, req: IndicatorRequest, tf: str, partners, offset: int,
             cfg: _Config) -> list[IndicatorObject]:
    n = cfg.num_candles
    main = _candles(store, req.instrument, tf, req.end, n + 1)
    if len(main) < n + 1:
        return []
    series = [_candles(store, p.instrument, tf, req.end, n + 4) for p in partners]
    label = PINE_HTF_LABEL.get(tf, tf)
    shown = main[1:]
    group_high = max(c.high for c in shown)
    group_low = min(c.low for c in shown)
    off = max(group_high - group_low, 1e-9) * SD_OFFSET_SHARE
    # Pine scans from the newest candle and keeps the first maximum: the rightmost one on ties.
    high_k = max(range(len(shown)), key=lambda k: (shown[k].high, k))
    made = req.end

    out = [IndicatorObject(
        module="sd", type="label", time_start=shown[high_k].time, created_at=made, price=group_high,
        text=label, slot=offset + high_k * cfg.spacing + cfg.spacing,
    )]
    for k, cur in enumerate(shown):
        prev = main[k]
        x = offset + k * cfg.spacing
        out.append(IndicatorObject(
            module="sd", type="candle", time_start=cur.time, time_end=bucket_end(cur.time, tf, calendar_of(req.instrument)), created_at=made,
            price=cur.open, price_top=cur.high, price_bottom=cur.low, price_end=cur.close,
            side="bull" if cur.close >= cur.open else "bear", text=label, slot=x,
        ))
        if cfg.tp_line and label == "4H" and k == n - 2:
            mid = (cur.high + cur.low) / 2
            out.append(IndicatorObject(
                module="sd", type="line", time_start=cur.time, created_at=made, price=mid, price_end=mid,
                dashed=True, text="tp", slot=x + cfg.candle_half_width, slot_end=x + cfg.candle_half_width + cfg.tp_bars,
            ))
        for side, failed in _sd_sides(cur, prev, partners, series) or []:
            out.append(IndicatorObject(
                module="sd", type="marker", side=side, time_start=cur.time, created_at=made,
                price=cur.high + off if side == "bear" else cur.low - off, slot=x,
                tooltip=f"{label} SD — {join_names([p.name for p in failed])}",
                partners=tuple(p.instrument for p in failed),
            ))
    return out


def _current_sd(store: Store, req: IndicatorRequest, partners) -> list[IndicatorObject]:
    if tf_seconds(req.tf) < CUR_SD_MIN_SECONDS:
        return []
    main = _candles(store, req.instrument, req.tf, req.end, CUR_SD_BARS + 1)
    if len(main) < CUR_SD_BARS + 1:
        return []
    series = [_candles(store, p.instrument, req.tf, req.end, CUR_SD_BARS + 4) for p in partners]
    out: list[IndicatorObject] = []
    for i in range(len(main) - CUR_SD_BARS, len(main)):
        cur = main[i]
        for side, failed in _sd_sides(cur, main[i - 1], partners, series) or []:
            out.append(IndicatorObject(
                module="sd", type="marker", side=side, time_start=cur.time, created_at=req.end,
                price=cur.high if side == "bear" else cur.low, anchor_time=cur.time,
                tooltip=f"Cari qrafik SD — {join_names([p.name for p in failed])}",
                partners=tuple(p.instrument for p in failed),
            ))
    return out


def compute_sd_history(store: Store, req: IndicatorRequest) -> list[IndicatorObject]:
    """Every closed HTF candle's SD over the whole range (parity checks against TradingView exports)."""
    tf = str(req.params.get("sd_tf", DEFAULT_TF))
    if tf == "chart":
        tf = req.tf
    if tf not in TF_SECONDS:
        raise ValueError(f"sd_tf: unknown timeframe {tf!r}")
    load_from = req.start - WARMUP_SECONDS - 2 * tf_seconds(tf)

    main = Series(tf, load_bars(store, req.instrument, tf, load_from, req.end), calendar_of(req.instrument))
    partners = [(p, Series(tf, load_bars(store, p.instrument, tf, load_from, req.end), calendar_of(p.instrument)))
                for p in pine_partners(req.instrument) if p.instrument in req.partners]
    if not main.bars or not partners:
        return []

    chart = Series(req.tf, load_bars(store, req.instrument, req.tf, load_from, req.end), calendar_of(req.instrument))
    chart_times = [b.time for b in chart.bars]
    label = PINE_HTF_LABEL.get(tf, tf)
    out: list[IndicatorObject] = []

    for k in range(1, len(main.bars)):
        cur, prev = main.bars[k], main.bars[k - 1]
        if not req.start <= cur.time < req.end:
            continue
        end = main.ends[k]
        moves = []
        for partner, series in partners:
            j = series.index_at(end)
            if j < 1:
                break   # a partner has no data here: Pine draws nothing (arraysOk is false)
            p_cur, p_prev = series.bars[j], series.bars[j - 1]
            moves.append((partner, p_cur.high > p_prev.high, p_cur.low < p_prev.low))
        else:
            for side, made_new, price in (("bear", cur.high > prev.high, cur.high),
                                          ("bull", cur.low < prev.low, cur.low)):
                if not made_new:
                    continue
                failed = [p for p, hi, lo in moves if not (hi if side == "bear" else lo)]
                if not failed:
                    continue
                out.append(IndicatorObject(
                    module="sd", type="marker", side=side, price=price,
                    time_start=cur.time, time_end=end, created_at=end,
                    anchor_time=_anchor(chart, chart_times, cur.time, end, side),
                    tooltip=f"{label} SD — {join_names([p.name for p in failed])}",
                    partners=tuple(p.instrument for p in failed),
                ))
    return out


def _anchor(chart: Series, times: list[int], start: int, end: int, side: str) -> int | None:
    """Chart-timeframe bar that made the HTF candle's high (bear) / low (bull); first one on ties.
    A chart timeframe above the HTF gives the chart bar that contains the candle."""
    lo = bisect_left(times, start)
    # include the chart bar that started before `start` but is still open at `start`
    if lo > 0 and chart.ends[lo - 1] > start:
        lo -= 1
    hi = bisect_right(times, end - 1)
    window = chart.bars[lo:hi]
    if not window:
        return None
    pick = max(window, key=lambda b: b.high) if side == "bear" else min(window, key=lambda b: b.low)
    return pick.time if bucket_end(pick.time, chart.tf, chart.cal) > start else None
