"""SSMT — sequential (quarterly) SMT. "last-version zen indicator.pine" lines 897-1240, bar by bar on
the chart timeframe, as Pine runs it.

Quarters (New York time, counted from 18:00, in seconds):
    cycleSec = 5400 ("90 Dəqiqə", default) | 21600 ("Günlük (6 saat)")
    secFromAsiaStart = secOfDay >= 64800 ? secOfDay - 64800 : secOfDay + 21600
    globalQIdx = secFromAsiaStart // cycleSec;  sessionIdx = globalQIdx // 4;  quarterIdx = globalQIdx % 4
A bar belongs to the quarter its OPEN time is in. "Micro 22.5 dəq" is not ported yet (owner's call).

Per chart bar:
- A new quarter (session or quarter index changed) closes the running one:
  - its Q box is drawn (qStartBar .. this bar, its high / low), at most ssmtMaxMarks (10) kept;
  - the closed quarter is compared with the one before it: main made a higher high and an enabled
    partner did not -> bearish SSMT (▼ at the quarter's high, dashed line), lows -> bullish (▲);
    symmetric mode: any instrument broke and not all did. Label "Qa→Qb SSMT — <partners>";
  - the running high / low start again from this bar; the live box and live marks are deleted.
  ssmtCrossSess is hard-coded true in Pine, so Q4 -> next Q1 is compared like any other pair.
- Otherwise the running quarter grows; its live box follows it and the live check (running quarter
  against the last closed one) shows / hides a "(canlı)" mark.

Runs only on charts below 1H, on the last heavyDrawLookbackBars (1500) + 1 bars before `end`
(withinHeavyLookback), so the first quarter there is partial, exactly as on TradingView.
Partner values are the partner's bar at the chart bar (request.security(p, "", ...), gaps_off);
na propagates like Pine's math.max.
"""
from dataclasses import dataclass, replace
from datetime import datetime

from market.instruments import calendar_of
from market.resample import NEW_YORK
from market.store import Store
from market.timeframes import tf_seconds

from .common import Series, join_names, load_bars, pine_partners
from .registry import IndicatorObject, IndicatorRequest

CYCLE_SECONDS = {"90m": 5400, "daily": 21600}
SESSIONS = {"all": -1, "asia": 0, "london": 1, "ny_am": 2, "ny_pm": 3}
LOOKBACK_BARS = 1500     # heavyDrawLookbackBars
MAX_MARKS = 10           # ssmtMaxMarks
QUARTER_NAMES = ("Q1", "Q2", "Q3", "Q4")


def quarter_of(t: int, cycle: int) -> tuple[int, int]:
    """(sessionIdx, quarterIdx) of a bar opening at UTC epoch t."""
    local = datetime.fromtimestamp(t, NEW_YORK)
    sec = local.hour * 3600 + local.minute * 60 + local.second
    from_asia = sec - 64800 if sec >= 64800 else sec + 21600
    g = from_asia // cycle
    return g // 4, g % 4


def _max(a: float | None, b: float | None) -> float | None:
    # Pine: na(q) ? v : math.max(q, v) — math.max with na gives na
    if a is None:
        return b
    return None if b is None else max(a, b)


def _min(a: float | None, b: float | None) -> float | None:
    if a is None:
        return b
    return None if b is None else min(a, b)


def _gt(a: float | None, b: float | None) -> bool:
    return a is not None and b is not None and a > b


def _lt(a: float | None, b: float | None) -> bool:
    return a is not None and b is not None and a < b


@dataclass
class _Capped:
    """A Pine array of drawings with a size limit: pushing past it deletes the oldest."""
    limit: int
    items: list[IndicatorObject]

    def push(self, obj: IndicatorObject, at: int, out: list[IndicatorObject]) -> None:
        self.items.append(obj)
        while len(self.items) > self.limit:
            out.append(replace(self.items.pop(0), removed_at=at))


def compute_ssmt(store: Store, req: IndicatorRequest) -> list[IndicatorObject]:
    params = req.params
    mode = str(params.get("ssmt_mode", "90m"))
    if mode not in CYCLE_SECONDS:
        raise ValueError(f"ssmt_mode must be one of {', '.join(CYCLE_SECONDS)}")
    session = str(params.get("ssmt_session", "all"))
    if session not in SESSIONS:
        raise ValueError(f"ssmt_session must be one of {', '.join(SESSIONS)}")
    symmetric = bool(params.get("ssmt_symmetric", False))
    max_marks = int(params.get("ssmt_max_marks", MAX_MARKS))
    lookback = int(params.get("ssmt_lookback_bars", LOOKBACK_BARS))

    chart_sec = tf_seconds(req.tf)
    if chart_sec >= 3600:
        return []   # Pine: only when timeframe.in_seconds < 3600
    cycle = CYCLE_SECONDS[mode]
    daily = mode == "daily"
    selected = SESSIONS[session]

    approx_from = req.end - (lookback + 10) * chart_sec * 3
    bars = load_bars(store, req.instrument, req.tf, approx_from, req.end)[-(lookback + 1):]
    if not bars:
        return []
    partners = [(p, Series(req.tf, load_bars(store, p.instrument, req.tf, bars[0].time - 7 * 86400, req.end), calendar_of(p.instrument)))
                for p in pine_partners(req.instrument) if p.instrument in req.partners]
    if not partners:
        return []
    chart = Series(req.tf, bars, calendar_of(req.instrument))
    n = len(partners)
    sym_tag = " (simmetrik)" if symmetric else ""

    out: list[IndicatorObject] = []
    q_boxes = _Capped(max_marks, [])
    marks = _Capped(max_marks, [])          # ssmtLabels (+ the swing lines, kept in step)

    prev_sess: int | None = None
    prev_q: int | None = None
    prev_q_of_prev: int | None = None
    live_ref_q: int | None = None
    q_h = q_l = None
    q_h_bar = q_l_bar = None
    q_ph: list[float | None] = [None] * n
    q_pl: list[float | None] = [None] * n
    prev_h = prev_l = None
    prev_ph: list[float | None] = [None] * n
    prev_pl: list[float | None] = [None] * n
    q_start: int | None = None
    live_box: IndicatorObject | None = None
    live_bear: IndicatorObject | None = None
    live_bull: IndicatorObject | None = None

    def partner_hl(bar_end: int) -> list[tuple[float, float] | None]:
        res = []
        for _, s in partners:
            j = s.index_at(bar_end)
            res.append((s.bars[j].high, s.bars[j].low) if j >= 0 else None)
        return res

    def verdict(m_h, m_l, p_h, p_l):   # noqa: ANN001, ANN202 — Pine's bear/bull SSMT and the partner names
        main_hi, main_lo = _gt(m_h, prev_h), _lt(m_l, prev_l)
        p_hi = [_gt(p_h[k], prev_ph[k]) for k in range(n)]
        p_lo = [_lt(p_l[k], prev_pl[k]) for k in range(n)]
        if symmetric:
            bear = (main_hi or any(p_hi)) and not (main_hi and all(p_hi))
            bull = (main_lo or any(p_lo)) and not (main_lo and all(p_lo))
            bear_who = [k for k in range(n) if p_hi[k] != main_hi]
            bull_who = [k for k in range(n) if p_lo[k] != main_lo]
        else:
            bear = main_hi and not all(p_hi)
            bull = main_lo and not all(p_lo)
            bear_who = [k for k in range(n) if main_hi and not p_hi[k]]
            bull_who = [k for k in range(n) if main_lo and not p_lo[k]]
        return bear, bull, bear_who, bull_who

    def names(who: list[int]) -> str:
        return join_names([partners[k][0].name for k in who])

    for i, bar in enumerate(bars):
        bar_end = chart.ends[i]
        sess, q = quarter_of(bar.time, cycle)
        pv = partner_hl(bar_end)
        transitioned = prev_sess is not None and (sess != prev_sess or q != prev_q)

        if transitioned:
            sess_ok = daily or selected == -1 or prev_sess == selected
            if sess_ok and q_start is not None and q_h is not None and q_l is not None and prev_q is not None:
                q_boxes.push(IndicatorObject(
                    module="ssmt", type="box", time_start=bars[q_start].time, time_end=bar.time,
                    price_top=q_h, price_bottom=q_l, text=QUARTER_NAMES[prev_q], created_at=bar_end), bar_end, out)
            if sess_ok and prev_h is not None and prev_q is not None:
                bear, bull, bear_who, bull_who = verdict(q_h, q_l, q_ph, q_pl)
                pair = f"{QUARTER_NAMES[prev_q_of_prev] if prev_q_of_prev is not None else '?'}→{QUARTER_NAMES[prev_q]}"
                for side, fired, who, price, at_bar in (("bear", bear, bear_who, q_h, q_h_bar),
                                                         ("bull", bull, bull_who, q_l, q_l_bar)):
                    if fired and price is not None and at_bar is not None and q_start is not None:
                        tip = f"{pair} SSMT{sym_tag} — {names(who)}"
                        marks.push(IndicatorObject(
                            module="ssmt", type="marker", side=side, price=price, time_start=bars[q_start].time,
                            time_end=bar.time, anchor_time=bars[at_bar].time, created_at=bar_end, tooltip=tip,
                            text=tip, partners=tuple(partners[k][0].instrument for k in who)), bar_end, out)

            prev_q_of_prev = prev_q
            live_ref_q = prev_q
            prev_h, prev_l = q_h, q_l
            prev_ph, prev_pl = list(q_ph), list(q_pl)
            q_h, q_l = bar.high, bar.low
            q_h_bar = q_l_bar = i
            q_ph = [v[0] if v else None for v in pv]
            q_pl = [v[1] if v else None for v in pv]
            q_start = i
            for live in (live_box, live_bear, live_bull):
                if live is not None:
                    out.append(replace(live, removed_at=bar_end))
            live_box = live_bear = live_bull = None
        else:
            if q_h is None or bar.high > q_h:
                q_h_bar = i
            if q_l is None or bar.low < q_l:
                q_l_bar = i
            q_h = bar.high if q_h is None else max(q_h, bar.high)
            q_l = bar.low if q_l is None else min(q_l, bar.low)
            for k, v in enumerate(pv):
                q_ph[k] = _max(q_ph[k], v[0] if v else None)
                q_pl[k] = _min(q_pl[k], v[1] if v else None)
            if q_start is None:
                q_start = i

            live_ok = daily or selected == -1 or sess == selected
            if live_ok:
                live_box = (IndicatorObject(module="ssmt", type="box", time_start=bars[q_start].time, time_end=bar.time,
                                            price_top=q_h, price_bottom=q_l, text=QUARTER_NAMES[q],
                                            tooltip="canlı", created_at=bar_end)
                            if live_box is None else
                            replace(live_box, time_end=bar.time, price_top=q_h, price_bottom=q_l))
            if live_ok and prev_h is not None:
                bear, bull, bear_who, bull_who = verdict(q_h, q_l, q_ph, q_pl)
                pair = f"{QUARTER_NAMES[live_ref_q] if live_ref_q is not None else '?'}→{QUARTER_NAMES[q]}"
                updated = []
                for side, fired, who, price, at_bar, current in (
                        ("bear", bear, bear_who, q_h, q_h_bar, live_bear),
                        ("bull", bull, bull_who, q_l, q_l_bar, live_bull)):
                    if fired and at_bar is not None:
                        tip = f"{pair} SSMT{sym_tag} (canlı) — {names(who)}"
                        fields = dict(price=price, time_end=bar.time, anchor_time=bars[at_bar].time, tooltip=tip,
                                      text=tip, partners=tuple(partners[k][0].instrument for k in who))
                        updated.append(IndicatorObject(module="ssmt", type="marker", side=side,
                                                       time_start=bars[q_start].time, created_at=bar_end, **fields)
                                       if current is None else replace(current, **fields))
                    else:
                        if current is not None:
                            out.append(replace(current, removed_at=bar_end))
                        updated.append(None)
                live_bear, live_bull = updated

        prev_sess, prev_q = sess, q

    out.extend(q_boxes.items)
    out.extend(marks.items)
    out.extend(o for o in (live_box, live_bear, live_bull) if o is not None)
    out.sort(key=lambda o: (o.created_at, o.time_start))
    return [o for o in out if o.time_end is None or o.time_end >= req.start]
