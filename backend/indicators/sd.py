"""SD — the Core HTF overlay's SD dots ("last-version zen indicator.pine", f_drawHtfGroup, lines 563-594).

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

from market.resample import bucket_end
from market.store import Store
from market.timeframes import TF_SECONDS, tf_seconds

from .common import PINE_HTF_LABEL, Series, join_names, load_bars, pine_partners
from .registry import IndicatorObject, IndicatorRequest

DEFAULT_TF = "H4"  # Pine: htfChoice default "4H"
WARMUP_SECONDS = 14 * 86400


def compute_sd(store: Store, req: IndicatorRequest) -> list[IndicatorObject]:
    tf = str(req.params.get("sd_tf", DEFAULT_TF))
    if tf == "chart":
        tf = req.tf
    if tf not in TF_SECONDS:
        raise ValueError(f"sd_tf: unknown timeframe {tf!r}")
    load_from = req.start - WARMUP_SECONDS - 2 * tf_seconds(tf)

    main = Series(tf, load_bars(store, req.instrument, tf, load_from, req.end))
    partners = [(p, Series(tf, load_bars(store, p.instrument, tf, load_from, req.end)))
                for p in pine_partners(req.instrument) if p.instrument in req.partners]
    if not main.bars or not partners:
        return []

    chart = Series(req.tf, load_bars(store, req.instrument, req.tf, load_from, req.end))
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
    return pick.time if bucket_end(pick.time, chart.tf) > start else None
