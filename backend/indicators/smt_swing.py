"""SMT (Swing) — "last-version zen indicator.pine" lines 2173-2730 (LuxAlgo "SMT Divergences" base,
CC BY-NC-SA 4.0, as modified in the indicator). Ported bar by bar on the chart timeframe.

Three parts, as in Pine:
1. Confirmed SMT (zs_divergence), one chain per (side, partner) on the MAIN instrument's pivots:
   the main pivot is paired with the partner's own pivot within ±zsLen bars and compared with the
   previous pair; if that finds nothing, the main pivot is compared with earlier unswept main pivots
   using the partner's high/low on the SAME two bars. Label on the pivot bar, evaluated 2*zsLen bars
   after it (zsLen bars to confirm the pivot + zsLen for a late partner pivot).
2. Mirror confirmed SMT (zs_divAlt): the same chain on the PARTNER's pivots, the main's value taken
   from the ±zsLen window around it (only if that extreme is not on the window edge). Drawn only when
   the main chain found nothing for that partner in the last 2*zsLen+1 bars.
3. Live SMT (f_zsPair / f_zsLive): symmetric pair check in both directions; the live mark moves
   with price and disappears when the condition stops holding.

Every Pine call site keeps its own `var` state, so each (side, partner[, direction]) gets its own
object here. Series reads beyond 300 bars (Pine's own buffers) or 280 (loop caps) give na.

Assumption to verify in parity: ta.pivothigh(src, L, L) takes the bar at L as pivot when the L bars
to its left are strictly lower and the L bars to its right are lower or equal (equal highs -> the
left one); pivotlow mirrored. na anywhere in the window -> no pivot.
"""
from dataclasses import dataclass, field, replace

from market.instruments import calendar_of, get_instrument
from market.store import Store
from market.timeframes import tf_seconds

from .common import Series, join_names, load_bars, pine_partners
from .registry import IndicatorObject, IndicatorRequest

ALLOWED_TF = {"M15", "H1", "H4", "D"}   # zsTfOk: "15", "60", "240", daily (and "480", not a timeframe here)
CALC_BARS = 2000
BUFFER = 300                       # f_zsPush keeps 300 values
LOOP_CAP = 280
MAX_CONFIRMED_LABELS = 100         # zsConfLbls kept on the last bar
FRACTALS = 60                      # zs_divergence keeps the last 60 three-bar swings

Num = float | None


def _gt(a: Num, b: Num) -> bool:
    return a is not None and b is not None and a > b


def _lt(a: Num, b: Num) -> bool:
    return a is not None and b is not None and a < b


def _fmt(v: Num) -> str:
    return "NaN" if v is None else f"{v:g}"


class _Engine:
    """Bar-indexed view of the eight Pine source series (zsB0..zsB7) at the current bar."""

    def __init__(self, series: list[list[Num]], length: int, min_dist: int, max_dist: int, tol: float) -> None:
        self.series = series        # code -> values per bar (0 main high, 1 main low, 2+2k / 3+2k partner k)
        self.L = length
        self.min_dist = min_dist
        self.max_dist = max_dist
        self.tol = tol
        self.i = 0

    def src(self, code: int, k: int) -> Num:
        """f_zsSrc: value k bars ago, na beyond the 300-value buffer."""
        if k < 0 or k >= min(self.i + 1, BUFFER):
            return None
        return self.series[code][self.i - k]

    def win_ext(self, code: int, off: int | None, is_high: bool) -> tuple[Num, int | None]:
        best: Num = None
        best_k: int | None = None
        if off is not None and off >= self.L and off + self.L <= LOOP_CAP:
            for k in range(off - self.L, off + self.L + 1):
                if self.is_swing(code, k, is_high) and (best is None or (self.src(code, k) > best if is_high
                                                                         else self.src(code, k) < best)):
                    best, best_k = self.src(code, k), k
        return (None, None) if best_k is None else (best, self.i - best_k)

    def is_swing(self, code: int, k: int, is_high: bool) -> bool:
        """The bar k bars ago is at least as high (low) as both neighbours (v3 three-bar swing)."""
        v, vl, vr = self.src(code, k), self.src(code, k + 1), self.src(code, k - 1)
        if v is None or vl is None or vr is None:
            return False
        return v >= vl and v >= vr if is_high else v <= vl and v <= vr

    def window_ext(self, code: int, k0: int, k1: int, is_high: bool) -> tuple[Num, int | None]:
        """Extreme of the bars k0..k1 ago (na skipped): (value, k)."""
        best: Num = None
        best_k: int | None = None
        for k in range(k0, k1 + 1):
            v = self.src(code, k)
            if v is not None and (best is None or (v > best if is_high else v < best)):
                best, best_k = v, k
        return best, best_k

    def range_ext(self, code: int, from_b: int | None, to_b: int | None, is_high: bool) -> tuple[Num, int | None]:
        best: Num = None
        best_k: int | None = None
        if from_b is not None and to_b is not None and to_b >= from_b:
            k0 = max(0, self.i - to_b)
            k1 = min(LOOP_CAP, self.i - from_b)
            for k in range(k0, k1 + 1):
                v = self.src(code, k)
                if v is not None and (best is None or (v > best if is_high else v < best)):
                    best, best_k = v, k
        return best, (None if best_k is None else self.i - best_k)

    def last_ext(self, code: int, length: int, is_high: bool) -> tuple[Num, int | None]:
        best: Num = None
        best_k: int | None = None
        if length <= self.max_dist + 2 * self.L + self.min_dist:
            for k in range(max(1, length)):
                v = self.src(code, k)
                if v is not None and (best is None or (v > best if is_high else v < best)):
                    best, best_k = v, k
        return best, (None if best_k is None else self.i - best_k)

    @staticmethod
    def better(is_high: bool, v1: Num, b1: int | None, v2: Num, b2: int | None) -> tuple[Num, int | None]:
        use2 = v2 is not None and (v1 is None or (v2 > v1 if is_high else v2 < v1))
        return (v2, b2) if use2 else (v1, b1)

    def d_ok(self, cur_b: int | None, sw_b: int | None) -> bool:
        return cur_b is not None and sw_b is not None and self.min_dist <= cur_b - sw_b <= self.max_dist


def pivots(values: list[Num], length: int, is_high: bool) -> list[Num]:
    """ta.pivothigh / ta.pivotlow(src, L, L): at bar i, the pivot value of bar i-L, else None."""
    out: list[Num] = [None] * len(values)
    for i in range(2 * length, len(values)):
        p = i - length
        v = values[p]
        if v is None:
            continue
        ok = True
        for j in range(p - length, p):
            w = values[j]
            if w is None or (w >= v if is_high else w <= v):
                ok = False
                break
        if ok:
            for j in range(p + 1, p + length + 1):
                w = values[j]
                if w is None or (w > v if is_high else w < v):
                    ok = False
                    break
        if ok:
            out[i] = v
    return out


@dataclass
class _Chain:
    """zs_divergence call site."""
    h_bars: list[int] = field(default_factory=list)
    h_vals: list[float] = field(default_factory=list)
    h_ps: list[Num] = field(default_factory=list)       # partner's value around each swing (zsPO)
    y1: Num = None
    sym_y1: Num = None
    x1: int | None = None
    p_vals: list[float] = field(default_factory=list)
    p_bars: list[int] = field(default_factory=list)
    smt: int = 0
    history: list[int] = field(default_factory=list)   # smt count per bar, for zsPhSmt[zsW]


@dataclass
class _Alt:
    """zs_divAlt call site."""
    py1: Num = None
    px1: int | None = None
    my1: Num = None
    mx1: int | None = None


@dataclass
class _Pair:
    """f_zsPair call site."""
    lb: int | None = None
    lv: Num = None
    pb0: int | None = None
    pv0: Num = None
    l_bw: Num = None
    l_bw_b: int | None = None
    l_an: Num = None
    l_an_b: int | None = None
    l_bn: Num = None
    l_bn_b: int | None = None
    p_bw: Num = None
    p_bw_b: int | None = None
    p_an: Num = None
    p_an_b: int | None = None
    p_bn: Num = None
    p_bn_b: int | None = None


def _chain_step(e: _Engine, c: _Chain, is_high: bool, m_raw: list[Num], p_raw: list[Num],
                p_at_b: Num, m_f: Num, p_f: Num) -> tuple[str, tuple[int, float, int, float] | None]:
    """One bar of zs_divergence. Returns (debug text, line (x_new, y_new, x_old, y_old)) when it fired.

    v3: the extra check's old references are the main's three-bar swings (m_f, the swing of the
    previous bar, with p_f = the partner's extreme of that bar ±1), and p_at_b is the partner's
    extreme from zsLen bars before the main pivot until now (zsPN).
    """
    i, L = e.i, e.L
    fired_line = None
    dbg = ""
    if m_f is not None:
        c.h_bars.append(i - 1)
        c.h_vals.append(m_f)
        c.h_ps.append(p_f)
        if len(c.h_bars) > FRACTALS:
            c.h_bars.pop(0)
            c.h_vals.pop(0)
            c.h_ps.pop(0)
    if p_raw[i] is not None:
        c.p_vals.append(p_raw[i])           # type: ignore[arg-type]
        c.p_bars.append(i - L)
        if len(c.p_vals) > 6:
            c.p_vals.pop(0)
            c.p_bars.pop(0)
    y2 = m_raw[i - L] if i - L >= 0 else None
    if y2 is not None:
        m_bar = i - 2 * L
        sym_y2: Num = None
        for k, pb in enumerate(c.p_bars):
            if abs(pb - m_bar) <= L:
                pv = c.p_vals[k]
                if sym_y2 is None or (pv > sym_y2 if is_high else pv < sym_y2):
                    sym_y2 = pv
        dist = 0 if c.x1 is None else m_bar - c.x1
        dist_ok = e.min_dist <= dist <= e.max_dist
        sym_diff_ok = (c.sym_y1 is not None and sym_y2 is not None
                       and abs(sym_y2 - c.sym_y1) > abs(c.sym_y1) * e.tol)
        fired = False
        if (dist_ok and sym_y2 is not None and c.y1 is not None and c.sym_y1 is not None and sym_diff_ok
                and (y2 - c.y1) * (sym_y2 - c.sym_y1) < 0):
            fired_line = (m_bar, y2, c.x1, c.y1)           # type: ignore[assignment]
            c.smt += 1
            fired = True
            dbg = (f"əsas {_fmt(c.y1)} → {_fmt(y2)}, partnyor {_fmt(c.sym_y1)} → {_fmt(sym_y2)} ({dist} şam)")
        if not fired and p_at_b is not None:
            ext: Num = None
            k = len(c.h_bars) - 1
            while k >= 0:
                d = m_bar - c.h_bars[k]
                if d > e.max_dist:
                    break
                if d > 0:
                    hv, hp = c.h_vals[k], c.h_ps[k]
                    unswept = ext is None or (hv >= ext if is_high else hv <= ext)
                    if (d >= e.min_dist and unswept and hp is not None and (y2 - hv) * (p_at_b - hp) < 0
                            and abs(p_at_b - hp) > abs(hp) * e.tol):
                        fired_line = (m_bar, y2, c.h_bars[k], hv)
                        c.smt += 1
                        dbg = f"əsas {_fmt(hv)} → {_fmt(y2)}, partnyor (eyni şamlar) {_fmt(hp)} → {_fmt(p_at_b)} ({d} şam)"
                        break
                    ext = hv if ext is None else (max(ext, hv) if is_high else min(ext, hv))
                k -= 1
        c.sym_y1 = sym_y2
        c.y1 = y2
        c.x1 = m_bar
    c.history.append(c.smt)
    return dbg, fired_line


def _alt_step(e: _Engine, a: _Alt, is_high: bool, p_raw: list[Num]) -> tuple[int, float, int, float] | None:
    """One bar of zs_divAlt. Returns (old_x, old_y, new_x, new_y) when it fired."""
    i, L = e.i, e.L
    y2 = p_raw[i - L] if i - L >= 0 else None
    if y2 is None:
        return None
    p_bar = i - 2 * L
    m2, m2_b = e.win_ext(0 if is_high else 1, 2 * L, is_high)
    dist = 0 if a.px1 is None else p_bar - a.px1
    dist_ok = e.min_dist <= dist <= e.max_dist
    out = None
    if (dist_ok and m2 is not None and a.mx1 is not None and m2_b - a.mx1 >= e.min_dist      # type: ignore[operator]
            and a.my1 is not None and a.py1 is not None and (y2 - a.py1) * (m2 - a.my1) < 0):
        out = (a.mx1, a.my1, m2_b, m2)
    a.py1, a.px1, a.my1, a.mx1 = y2, p_bar, m2, m2_b
    return out   # type: ignore[return-value]


def _pair_step(e: _Engine, s: _Pair, is_high: bool, a_raw: list[Num], a_code: int, b_code: int) -> dict:
    """One bar of f_zsPair (A = the instrument whose swing is the reference, B = the other)."""
    i, L, md = e.i, e.L, e.min_dist
    a_prev = a_raw[i - L] if i - L >= 0 else None
    a_src, b_src = e.src(a_code, 0), e.src(b_code, 0)
    if a_prev is not None:
        s.pb0, s.pv0 = s.lb, s.lv
        s.p_bw, s.p_bw_b, s.p_an, s.p_an_b, s.p_bn, s.p_bn_b = s.l_bw, s.l_bw_b, s.l_an, s.l_an_b, s.l_bn, s.l_bn_b
        s.lb, s.lv = i - 2 * L, a_prev
        s.l_bw, s.l_bw_b = e.win_ext(b_code, 2 * L, is_high)
        s.l_an, s.l_an_b = e.range_ext(a_code, s.lb + 1, min(i, s.lb + md), is_high)
        s.l_bn, s.l_bn_b = e.range_ext(b_code, s.lb + 1, min(i, s.lb + md), is_high)
    elif s.lb is not None and s.lb + 2 * L < i <= s.lb + md:
        s.l_an, s.l_an_b = e.better(is_high, s.l_an, s.l_an_b, a_src, i)
        s.l_bn, s.l_bn_b = e.better(is_high, s.l_bn, s.l_bn_b, b_src, i)
    len_a = 1 if s.lb is None else min(200, max(1, i - s.lb))
    a_c0, a_c0_b = e.last_ext(a_code, len_a, is_high)
    use_old = (s.pv0 is not None and s.lv is not None
               and ((_gt(s.pv0, s.lv) and _gt(a_c0, s.pv0)) if is_high else (_lt(s.pv0, s.lv) and _lt(a_c0, s.pv0)))
               and e.d_ok(a_c0_b, s.pb0))
    ab = s.pb0 if use_old else s.lb
    av = s.pv0 if use_old else s.lv
    bv0 = s.p_bw if use_old else s.l_bw
    bb0 = s.p_bw_b if use_old else s.l_bw_b
    a_n, a_nb = (s.p_an, s.p_an_b) if use_old else (s.l_an, s.l_an_b)
    b_n, b_nb = (s.p_bn, s.p_bn_b) if use_old else (s.l_bn, s.l_bn_b)
    av_r, ab_r = e.better(is_high, av, ab, a_n, a_nb)
    bv, bb = e.better(is_high, bv0, bb0, None if bv0 is None else b_n, b_nb)
    has_a = ab_r is not None and i - ab_r >= md
    has_b = bb is not None and i - bb >= md
    len_fa = max(1, min(200, i - (ab_r if ab_r is not None else i) - md + 1))
    len_fb = max(1, min(200, i - (bb if bb is not None else i) - md + 1))
    a_cur, a_cur_b = e.last_ext(a_code, len_fa, is_high)
    b_cur, b_cur_b = e.last_ext(b_code, len_fb, is_high)
    t = e.tol
    took = _gt if is_high else _lt
    a_took = has_a and took(a_cur, av_r)
    a_no = has_a and (_lt(a_cur, av_r * (1 - t)) if is_high else _gt(a_cur, av_r * (1 + t))) if av_r is not None else False
    b_took = has_b and took(b_cur, bv)
    b_no = has_b and (_lt(b_cur, bv * (1 - t)) if is_high else _gt(b_cur, bv * (1 + t))) if bv is not None else False
    ok_a = has_a and a_cur_b is not None and ab is not None and a_cur_b - ab <= e.max_dist
    ok_b = has_b and b_cur_b is not None and ab is not None and b_cur_b - ab <= e.max_dist
    return dict(ok=av_r is not None and bv is not None, ab=ab_r, av=av_r, a_cb=a_cur_b, a_c=a_cur, a_t=a_took,
                a_n=a_no, ok_a=ok_a, bb=bb, bv=bv, b_cb=b_cur_b, b_c=b_cur, b_t=b_took, b_n=b_no, ok_b=ok_b)


def _st(took: bool, no: bool) -> str:
    return " (keçib)" if took else " (keçməyib)" if no else " (bərabər)"


def _fast_step(e: _Engine, is_high: bool, m_code: int, p_code: int, ticker: str, p_name: str):  # noqa: ANN202
    """f_zsFast (v3): the main took its three-bar swing zsMinDist..zsMaxDist bars ago, the partner
    did not take its extreme around that swing. (signal, x1, y1, x2, y2, details)."""
    i, L, t = e.i, e.L, e.tol
    for k in range(e.min_dist, e.max_dist + 1):
        if not e.is_swing(m_code, k, is_high):
            continue
        v = e.src(m_code, k)
        brk = None
        for j in range(k - 1, -1, -1):
            mj = e.src(m_code, j)
            if mj is not None and (mj > v if is_high else mj < v):
                brk = j
                break
        if brk is None:
            continue
        if k - brk < e.min_dist:
            break
        mc, mc_k = e.window_ext(m_code, 0, brk, is_high)
        pr, _ = e.window_ext(p_code, max(brk + 1, k - L), k + L, is_high)
        pc, _ = e.window_ext(p_code, 0, brk, is_high)
        m_took = mc is not None and (mc > v * (1 + t) if is_high else mc < v * (1 - t))
        p_no = pr is not None and pc is not None and (pc < pr * (1 - t) if is_high else pc > pr * (1 + t))
        if m_took and p_no:
            txt = (f"\n{ticker}: indiki={_fmt(mc)} referans={_fmt(v)} (keçib)"
                   f"\n{p_name}: indiki={_fmt(pc)} referans={_fmt(pr)} (keçməyib)")
            return True, i - k, v, i - mc_k, mc, txt   # type: ignore[operator]
        break
    return False, None, None, None, None, ""


def _live_step(e: _Engine, p1: _Pair, p2: _Pair, is_high: bool, m_raw: list[Num], m_code: int,
               p_raw: list[Num], p_code: int, symmetric: bool, ticker: str, p_name: str):  # noqa: ANN202
    """f_zsLive for one partner: (signal, x1, y1, x2, y2, details)."""
    r1 = _pair_step(e, p1, is_high, m_raw, m_code, p_code)
    r2 = _pair_step(e, p2, is_high, p_raw, p_code, m_code)
    L, md = e.L, e.min_dist
    al1 = r1["a_cb"] is not None and r1["b_cb"] is not None and abs(r1["a_cb"] - r1["b_cb"]) <= L
    al2 = r2["a_cb"] is not None and r2["b_cb"] is not None and abs(r2["a_cb"] - r2["b_cb"]) <= L
    s1m = r1["ok"] and al1 and r1["a_t"] and r1["b_n"] and r1["ok_a"]
    s1p = r1["ok"] and al1 and symmetric and r1["b_t"] and r1["a_n"] and r1["ok_b"]
    s2m = r2["ok"] and al2 and r2["b_t"] and r2["a_n"] and r2["ok_b"]
    s2p = r2["ok"] and al2 and symmetric and r2["a_t"] and r2["b_n"] and r2["ok_a"]
    both = (r1["a_t"] or r2["b_t"]) and (r1["b_t"] or r2["a_t"])
    s1 = (s1m or s1p) and not both
    s2 = (s2m or s2p) and not both
    x1 = r1["ab"] if s1 else r2["bb"]
    y1 = r1["av"] if s1 else r2["bv"]
    x2 = r1["a_cb"] if s1 else r2["b_cb"]
    y2 = r1["a_c"] if s1 else r2["b_c"]
    if s1:
        txt = (f"\n{ticker}: indiki={_fmt(r1['a_c'])} referans={_fmt(r1['av'])}{_st(r1['a_t'], r1['a_n'])}"
               f"\n{p_name}: indiki={_fmt(r1['b_c'])} referans={_fmt(r1['bv'])}{_st(r1['b_t'], r1['b_n'])}")
    elif s2:
        txt = (f"\n{ticker}: indiki={_fmt(r2['b_c'])} referans={_fmt(r2['bv'])}{_st(r2['b_t'], r2['b_n'])}"
               f"\n{p_name}: indiki={_fmt(r2['a_c'])} referans={_fmt(r2['av'])}{_st(r2['a_t'], r2['a_n'])}")
    else:
        txt = ""
    signal = (s1 or s2) and x1 is not None and x2 is not None and x2 - x1 >= md
    if not signal:
        fast = _fast_step(e, is_high, m_code, p_code, ticker, p_name)
        if fast[0]:
            return fast
    return signal, x1, y1, x2, y2, txt


def compute_smt_swing(store: Store, req: IndicatorRequest) -> list[IndicatorObject]:
    params = req.params
    if req.tf not in ALLOWED_TF:
        return []
    L = int(params.get("smt_len", 3))
    min_dist = int(params.get("smt_min_dist", 3))
    max_dist = int(params.get("smt_max_dist_h" if tf_seconds(req.tf) >= 14400 else "smt_max_dist_l",
                              10 if tf_seconds(req.tf) >= 14400 else 15))
    tol = float(params.get("smt_tol_pct", 0.01)) / 100
    symmetric = bool(params.get("smt_symmetric", False))

    chart_sec = tf_seconds(req.tf)
    bars = load_bars(store, req.instrument, req.tf, req.end - (CALC_BARS + 10) * chart_sec * 3, req.end)[-CALC_BARS:]
    slots = [(p, p.instrument in req.partners) for p in pine_partners(req.instrument)]
    if not bars or not any(on for _, on in slots):
        return []
    chart = Series(req.tf, bars, calendar_of(req.instrument))
    ticker = get_instrument(req.instrument).tv_symbol.split(":")[-1]

    series: list[list[Num]] = [[b.high for b in bars], [b.low for b in bars]]
    for p, _ in slots:
        ps = Series(req.tf, load_bars(store, p.instrument, req.tf, bars[0].time - 7 * 86400, req.end), calendar_of(p.instrument))
        hs: list[Num] = []
        ls: list[Num] = []
        for end in chart.ends:
            j = ps.index_at(end)
            hs.append(ps.bars[j].high if j >= 0 else None)
            ls.append(ps.bars[j].low if j >= 0 else None)
        series += [hs, ls]
    e = _Engine(series, L, min_dist, max_dist, tol)
    raw = [pivots(s, L, is_high=(code % 2 == 0)) for code, s in enumerate(series)]
    fractals = (pivots(series[0], 1, is_high=True), pivots(series[1], 1, is_high=False))   # zsFrH / zsFrL

    def p_ext(code: int, length: int, idx: int, is_high: bool) -> Num:
        """ta.highest / ta.lowest(partner, length) at bar idx, na skipped."""
        vals = [v for v in series[code][max(0, idx - length + 1):idx + 1] if v is not None]
        return (max(vals) if is_high else min(vals)) if vals else None

    sides = (("bear", True), ("bull", False))
    chains = {(sd, k): _Chain() for sd, _ in sides for k in range(len(slots))}
    alts = {(sd, k): _Alt() for sd, _ in sides for k in range(len(slots))}
    pairs = {(sd, k): (_Pair(), _Pair()) for sd, _ in sides for k in range(len(slots))}
    width = 2 * L + 1

    out: list[IndicatorObject] = []
    confirmed: list[IndicatorObject] = []
    live: dict[str, IndicatorObject | None] = {"bear": None, "bull": None}

    def t(idx: int) -> int:
        return bars[idx].time

    for i in range(len(bars)):
        e.i = i
        bar_end = chart.ends[i]
        for side, is_high in sides:
            m_code = 0 if is_high else 1
            # 1. confirmed (main chain), per partner
            fired_names, dbgs, lines = [], [], []
            for k, (p, on) in enumerate(slots):
                if not on:
                    continue
                p_code = 2 + 2 * k + (0 if is_high else 1)
                p_at_b = p_ext(p_code, 3 * L + 1, i, is_high)       # zsPN
                p_f = p_ext(p_code, 3, i, is_high)                   # zsPO
                dbg, line = _chain_step(e, chains[(side, k)], is_high, raw[m_code], raw[p_code], p_at_b,
                                        fractals[m_code][i], p_f)
                if line is not None:
                    fired_names.append(p.name)
                    lines.append((p, line))
                if dbg:
                    dbgs.append(f"{p.name}: {dbg}")
            pivot_y = raw[m_code][i - L] if i - L >= 0 else None
            if pivot_y is not None and fired_names:
                for p, (xn, yn, xo, yo) in lines:
                    confirmed.append(IndicatorObject(
                        module="smt_swing", type="line", side=side, time_start=t(xo), price=yo, time_end=t(xn),
                        price_end=yn, created_at=bar_end, partners=(p.instrument,)))
                confirmed.append(IndicatorObject(
                    module="smt_swing", type="marker", side=side, time_start=t(i - 2 * L), anchor_time=t(i - 2 * L),
                    price=pivot_y, text=join_names(fired_names), tooltip="\n".join(dbgs), created_at=bar_end,
                    partners=tuple(p.instrument for p, _ in lines)))

            # 2. mirror confirmed, per partner, only if the main chain was quiet for 2*zsLen+1 bars
            alt_names, alt_insts, alt_first = [], [], None
            for k, (p, on) in enumerate(slots):
                if not on:
                    continue
                p_code = 2 + 2 * k + (0 if is_high else 1)
                hit = _alt_step(e, alts[(side, k)], is_high, raw[p_code])
                hist = chains[(side, k)].history
                quiet = len(hist) > width and hist[-1] == hist[-1 - width]
                if hit is not None and quiet:
                    alt_names.append(p.name)
                    alt_insts.append(p.instrument)
                    alt_first = alt_first or hit
            if alt_first is not None:
                ox, oy, nx, ny = alt_first
                confirmed.append(IndicatorObject(
                    module="smt_swing", type="line", side=side, time_start=t(ox), price=oy, time_end=t(nx),
                    price_end=ny, created_at=bar_end))
                confirmed.append(IndicatorObject(
                    module="smt_swing", type="marker", side=side, time_start=t(nx), anchor_time=t(nx), price=ny,
                    text=join_names(alt_names), created_at=bar_end, partners=tuple(alt_insts),
                    tooltip=f"{ticker}: {_fmt(oy)} → {_fmt(ny)} (partnyorun swing-inə görə)"))

            # 3. live
            hits = []
            for k, (p, on) in enumerate(slots):
                if not on:
                    continue
                p_code = 2 + 2 * k + (0 if is_high else 1)
                p1, p2 = pairs[(side, k)]
                res = _live_step(e, p1, p2, is_high, raw[m_code], m_code, raw[p_code], p_code, symmetric, ticker, p.name)
                if res[0]:
                    hits.append((p, res))
            current = live[side]
            if hits:
                _, (_, x1, y1, x2, y2, _) = hits[0]
                tip = (f"SMT{' (simmetrik)' if symmetric else ''} (canlı) — {join_names([p.name for p, _ in hits])}"
                       + "".join(r[5] for _, r in hits))
                fields = dict(time_start=t(x1), price=y1, time_end=t(x2), price_end=y2, anchor_time=t(x2),
                              tooltip=tip, text="", partners=tuple(p.instrument for p, _ in hits))
                live[side] = (IndicatorObject(module="smt_swing", type="line", side=side, created_at=bar_end,
                                              dashed=True, **fields)
                              if current is None else replace(current, **fields))
            elif current is not None:
                out.append(replace(current, removed_at=bar_end))
                live[side] = None

    # zsConfLbls: only the last 100 labels survive on the last bar (lines are not capped there)
    labels = [o for o in confirmed if o.type == "marker"]
    for old in labels[:-MAX_CONFIRMED_LABELS]:
        confirmed[confirmed.index(old)] = replace(old, removed_at=chart.ends[-1])
    out.extend(confirmed)
    out.extend(o for o in live.values() if o is not None)
    out.sort(key=lambda o: (o.created_at, o.time_start))
    return [o for o in out if (o.time_end or o.time_start) >= req.start]
