import {IBar} from '../../chart';
import {atr, ema, highest, hma, ISeriesValues, lowest, rma, rsi, sma, stdev, trueRange, wma} from './math';
import {IInputDef, IInputValue, IPlacement, IPlotDef, ITechnicalDef, ITechShape} from './types';
import {BLUE, f, GREEN, GREY, len, level, line, mult, n, ORANGE, PURPLE, RED, s, src} from './builders';

/**
 * Own versions of the most used community indicators on TradingView, written here from the public
 * formulas behind them (no author's code is copied). They are listed under "Community" with the ZEN tag.
 */

type IV = ISeriesValues;
type IInputs = Record<string, IInputValue>;

const LIME = '#00E676';
const MAROON = '#880E4F';
const MAX_SIGNALS = 300;

const blank = (k: number): IV => new Array(k).fill(null);
const hist = (key: string, label: string, color: string): IPlotDef => ({key, label, color, kind: 'histogram'});
const dots = (key: string, label: string, color: string): IPlotDef => ({key, label, color, kind: 'dots'});
const slopeColors = (v: IV, up = GREEN, down = RED, lag = 1) =>
    v.map((x, i) => (x === null ? null : x >= (v[i - lag] ?? x) ? up : down));
const toggleSignals: IInputDef = {key: 'signals', label: 'Buy / sell labels', type: 'bool', default: 'Yes'};
const showSignals = (inp: IInputs) => inp.signals !== 'No';

// Buy / sell labels at the bars where the direction turns (the last ones only).
const signalLabels = (bars: IBar[], dir: number[], on: boolean): ITechShape[] => {
    if (!on) {
        return [];
    }
    const out: ITechShape[] = [];
    for (let i = 1; i < bars.length; i++) {
        if (dir[i] === 1 && dir[i - 1] === -1) {
            out.push({kind: 'label', i, price: bars[i].low, text: 'Buy', color: GREEN, below: true});
        } else if (dir[i] === -1 && dir[i - 1] === 1) {
            out.push({kind: 'label', i, price: bars[i].high, text: 'Sell', color: RED, below: false});
        }
    }
    return out.slice(-MAX_SIGNALS);
};

// Linear regression value at the last point of each window.
const linreg = (v: IV, k: number): IV => v.map((_, i) => {
    if (i < k - 1) {
        return null;
    }
    let sx = 0;
    let sy = 0;
    let sxy = 0;
    let sxx = 0;
    for (let j = 0; j < k; j++) {
        const y = v[i - k + 1 + j];
        if (y === null) {
            return null;
        }
        sx += j;
        sy += y;
        sxy += j * y;
        sxx += j * j;
    }
    const slope = (k * sxy - sx * sy) / (k * sxx - sx * sx || 1);
    return (sy - slope * sx) / k + slope * (k - 1);
});

const stochOf = (v: IV, k: number): IV => {
    const hi = highest(v, k);
    const lo = lowest(v, k);
    return v.map((x, i) => {
        const h = hi[i];
        const l = lo[i];
        if (x === null || h === null || l === null) {
            return null;
        }
        return h === l ? null : ((x - l) / (h - l)) * 100;
    });
};

const def = (id: string, name: string, short: string, placement: IPlacement, inputs: IInputDef[], plots: IPlotDef[],
             compute: ITechnicalDef['compute'], extra: Partial<ITechnicalDef> = {}): ITechnicalDef =>
    ({id, name, short, placement, inputs, plots, compute, author: 'ZEN', ...extra});

// ---- Trend lines and stops over the candles ---------------------------------------------------

// A trailing stop ATR × sensitivity away from the close; it flips when the close crosses it ("UT Bot" idea).
const atrTrail = (bars: IBar[], inp: IInputs) => {
    const a = atr(bars, n(inp, 'atrLength'));
    const key = f(inp, 'sensitivity');
    const stop = blank(bars.length);
    const dir: number[] = new Array(bars.length).fill(0);
    let prev: number | null = null;
    bars.forEach((b, i) => {
        const av = a[i];
        if (av === null) {
            return;
        }
        const c = b.close;
        const pc = bars[i - 1]?.close ?? c;
        const loss = key * av;
        let next: number;
        if (prev === null) {
            next = c - loss;
        } else if (c > prev && pc > prev) {
            next = Math.max(prev, c - loss);
        } else if (c < prev && pc < prev) {
            next = Math.min(prev, c + loss);
        } else {
            next = c > prev ? c - loss : c + loss;
        }
        stop[i] = next;
        dir[i] = c > next ? 1 : -1;
        prev = next;
    });
    return {stop, dir};
};

// The range filter: a price filter that only moves when the price leaves a smoothed average range.
const rangeFilter = (bars: IBar[], inp: IInputs) => {
    const x = s(bars, inp);
    const t = n(inp, 'period');
    const absChange = x.map((v, i) => (i ? Math.abs(v - x[i - 1]) : null));
    const range = ema(ema(absChange, t), t * 2 - 1).map((v) => (v === null ? null : v * f(inp, 'mult')));
    const filt = blank(x.length);
    const dir: number[] = new Array(x.length).fill(0);
    let prev: number | null = null;
    let d = 0;
    x.forEach((v, i) => {
        const r = range[i];
        if (r === null) {
            return;
        }
        const p: number = prev ?? v;
        const next: number = v > p ? (v - r < p ? p : v - r) : (v + r > p ? p : v + r);
        if (prev !== null) {
            d = next > prev ? 1 : next < prev ? -1 : d;
        }
        filt[i] = next;
        dir[i] = d;
        prev = next;
    });
    return {filt, range, dir};
};

const supertrendDir = (bars: IBar[], inp: IInputs) => {
    const a = atr(bars, n(inp, 'atrLength'));
    const factor = f(inp, 'factor');
    const line_ = blank(bars.length);
    const dir: number[] = new Array(bars.length).fill(0);
    let lower = 0;
    let upper = 0;
    let d = 1;
    let started = false;
    bars.forEach((b, i) => {
        const av = a[i];
        if (av === null) {
            return;
        }
        const mid = (b.high + b.low) / 2;
        let lb = mid - factor * av;
        let ub = mid + factor * av;
        const pc = bars[i - 1]?.close ?? b.close;
        if (started) {
            lb = lb > lower || pc < lower ? lb : lower;
            ub = ub < upper || pc > upper ? ub : upper;
            if (d === -1 && b.close > upper) {
                d = 1;
            } else if (d === 1 && b.close < lower) {
                d = -1;
            }
        }
        started = true;
        lower = lb;
        upper = ub;
        line_[i] = d === 1 ? lb : ub;
        dir[i] = d;
    });
    return {line: line_, dir};
};

const t3 = (v: IV, k: number, vf: number): IV => {
    const e1 = ema(v, k);
    const e2 = ema(e1, k);
    const e3 = ema(e2, k);
    const e4 = ema(e3, k);
    const e5 = ema(e4, k);
    const e6 = ema(e5, k);
    const c1 = -(vf ** 3);
    const c2 = 3 * vf ** 2 + 3 * vf ** 3;
    const c3 = -6 * vf ** 2 - 3 * vf - 3 * vf ** 3;
    const c4 = 1 + 3 * vf + vf ** 3 + 3 * vf ** 2;
    return v.map((_, i) => {
        const a = e6[i];
        const b = e5[i];
        const c = e4[i];
        const d = e3[i];
        return a === null || b === null || c === null || d === null ? null : c1 * a + c2 * b + c3 * c + c4 * d;
    });
};

const kama = (v: number[], k: number, fast: number, slow: number): IV => {
    const out = blank(v.length);
    const fs = 2 / (fast + 1);
    const ss = 2 / (slow + 1);
    let prev: number | null = null;
    v.forEach((x, i) => {
        if (i < k) {
            return;
        }
        let noise = 0;
        for (let j = i - k + 1; j <= i; j++) {
            noise += Math.abs(v[j] - v[j - 1]);
        }
        const er = noise ? Math.abs(x - v[i - k]) / noise : 0;
        const sc = (er * (fs - ss) + ss) ** 2;
        prev = prev === null ? x : prev + sc * (x - prev);
        out[i] = prev;
    });
    return out;
};

// A Gaussian-kernel average of the last bars (only past bars: it does not repaint).
const kernel = (v: number[], h: number): IV => {
    const w = Math.max(2, Math.ceil(h * 5));
    const weights = Array.from({length: w}, (_, j) => Math.exp(-(j * j) / (2 * h * h)));
    const total = weights.reduce((a, b) => a + b, 0);
    return v.map((_, i) => {
        if (i < w - 1) {
            return null;
        }
        let acc = 0;
        for (let j = 0; j < w; j++) {
            acc += v[i - j] * weights[j];
        }
        return acc / total;
    });
};

const cci = (bars: IBar[], k: number): IV => {
    const tp = bars.map((b) => (b.high + b.low + b.close) / 3);
    const mean = sma(tp, k);
    return tp.map((x, i) => {
        const m = mean[i];
        if (m === null) {
            return null;
        }
        let dev = 0;
        for (let j = i - k + 1; j <= i; j++) {
            dev += Math.abs(tp[j] - m);
        }
        dev /= k;
        return dev ? (x - m) / (0.015 * dev) : 0;
    });
};

// ---- Definitions ------------------------------------------------------------------------------

export const COMMUNITY_TECHNICALS: ITechnicalDef[] = [
    def('atr_trail_signals', 'ATR trailing stop with buy / sell signals (UT Bot style)', 'ATR Trail', 'overlay',
        [mult('sensitivity', 'Sensitivity', 1), len('atrLength', 10, 'ATR length'), toggleSignals],
        [line('stop', 'Trailing stop', GREEN, 2)],
        (bars, inp) => {
            const {stop, dir} = atrTrail(bars, inp);
            return {values: {stop}, colors: {stop: dir.map((d) => (d === 1 ? GREEN : d === -1 ? RED : null))},
                shapes: signalLabels(bars, dir, showSignals(inp))};
        }, {marks: true}),

    def('range_filter', 'Range filter with buy / sell signals', 'Range Filter', 'overlay',
        [src(), len('period', 100, 'Sampling period'), mult('mult', 'Range multiplier', 3), toggleSignals],
        [line('filt', 'Filter', GREEN, 2), line('hi', 'High band', GREY), line('lo', 'Low band', GREY)],
        (bars, inp) => {
            const {filt, range, dir} = rangeFilter(bars, inp);
            const band = (k: number) => filt.map((v, i) => (v === null || range[i] === null ? null : v + k * (range[i] as number)));
            return {values: {filt, hi: band(1), lo: band(-1)},
                colors: {filt: dir.map((d) => (d === 1 ? GREEN : d === -1 ? RED : GREY))},
                shapes: signalLabels(bars, dir, showSignals(inp))};
        }, {marks: true}),

    def('supertrend_signals', 'Supertrend with buy / sell signals', 'ST Signals', 'overlay',
        [len('atrLength', 10, 'ATR length'), mult('factor', 'Factor', 3), toggleSignals],
        [line('st', 'Supertrend', GREEN, 2)],
        (bars, inp) => {
            const {line: st, dir} = supertrendDir(bars, inp);
            const broken = st.map((v, i) => (i && dir[i] !== dir[i - 1] ? null : v));
            return {values: {st: broken}, colors: {st: dir.map((d) => (d === 1 ? GREEN : RED))},
                shapes: signalLabels(bars, dir, showSignals(inp))};
        }, {marks: true}),

    def('chandelier_exit', 'Chandelier exit', 'CE', 'overlay',
        [len('length', 22, 'ATR period'), mult('mult', 'ATR multiplier', 3), toggleSignals],
        [line('long', 'Long stop', GREEN, 2), line('short', 'Short stop', RED, 2)],
        (bars, inp) => {
            const k = n(inp, 'length');
            const m = f(inp, 'mult');
            const a = atr(bars, k);
            const closes = bars.map((b) => b.close);
            const hi = highest(closes, k);
            const lo = lowest(closes, k);
            const long = blank(bars.length);
            const short = blank(bars.length);
            const dir: number[] = new Array(bars.length).fill(0);
            let ls: number | null = null;
            let ss: number | null = null;
            let d = 1;
            bars.forEach((b, i) => {
                const av = a[i];
                if (av === null || hi[i] === null || lo[i] === null) {
                    return;
                }
                const pc = bars[i - 1]?.close ?? b.close;
                let nl = (hi[i] as number) - m * av;
                let ns = (lo[i] as number) + m * av;
                if (ls !== null && pc > ls) {
                    nl = Math.max(nl, ls);
                }
                if (ss !== null && pc < ss) {
                    ns = Math.min(ns, ss);
                }
                if (ss !== null && b.close > ss) {
                    d = 1;
                } else if (ls !== null && b.close < ls) {
                    d = -1;
                }
                ls = nl;
                ss = ns;
                dir[i] = d;
                if (d === 1) {
                    long[i] = nl;
                } else {
                    short[i] = ns;
                }
            });
            return {values: {long, short}, shapes: signalLabels(bars, dir, showSignals(inp))};
        }, {marks: true}),

    def('ssl_channel', 'SSL channel', 'SSL', 'overlay', [len('length', 10, 'Period')],
        [line('up', 'SSL up', GREEN, 2), line('down', 'SSL down', RED, 2)],
        (bars, inp) => {
            const k = n(inp, 'length');
            const sh = sma(bars.map((b) => b.high), k);
            const sl = sma(bars.map((b) => b.low), k);
            const up = blank(bars.length);
            const down = blank(bars.length);
            let hlv = 0;
            bars.forEach((b, i) => {
                const h = sh[i];
                const l = sl[i];
                if (h === null || l === null) {
                    return;
                }
                hlv = b.close > h ? 1 : b.close < l ? -1 : hlv;
                up[i] = hlv < 0 ? l : h;
                down[i] = hlv < 0 ? h : l;
            });
            return {values: {up, down}};
        }),

    def('hull_suite', 'Hull suite (trend coloured Hull MA)', 'Hull Suite', 'overlay', [src(), len('length', 55)],
        [line('hull', 'Hull MA', GREEN, 2), line('lag', 'Hull MA, 2 bars back', GREEN, 1)],
        (bars, inp) => {
            const h = hma(s(bars, inp), n(inp, 'length'));
            const lag = h.map((_, i) => h[i - 2] ?? null);
            const c = slopeColors(h, GREEN, RED, 2);
            return {values: {hull: h, lag}, colors: {hull: c, lag: c}};
        }, {fills: [{key: 'band', label: 'Band', from: 'hull', to: 'lag', color: 'rgba(8, 153, 129, 0.2)', colorBelow: 'rgba(242, 54, 69, 0.2)'}]}),

    def('zlema_trend', 'Zero lag trend with volatility bands', 'ZL Trend', 'overlay',
        [src(), len('length', 70), mult('mult', 'Band multiplier', 1.2), toggleSignals],
        [line('zl', 'Zero lag EMA', GREEN, 2), line('hi', 'Upper band', GREY), line('lo', 'Lower band', GREY)],
        (bars, inp) => {
            const x = s(bars, inp);
            const k = n(inp, 'length');
            const lag = Math.floor((k - 1) / 2);
            const zl = ema(x.map((v, i) => (i >= lag ? v + (v - x[i - lag]) : null)), k);
            const vol = highest(atr(bars, k), k * 3).map((v) => (v === null ? null : v * f(inp, 'mult')));
            const hi = zl.map((v, i) => (v === null || vol[i] === null ? null : v + (vol[i] as number)));
            const lo = zl.map((v, i) => (v === null || vol[i] === null ? null : v - (vol[i] as number)));
            const dir: number[] = new Array(bars.length).fill(0);
            let d = 0;
            x.forEach((v, i) => {
                if (hi[i - 1] != null && v > (hi[i - 1] as number)) {
                    d = 1;
                } else if (lo[i - 1] != null && v < (lo[i - 1] as number)) {
                    d = -1;
                }
                dir[i] = d;
            });
            return {values: {zl, hi, lo}, colors: {zl: dir.map((t) => (t === 1 ? GREEN : t === -1 ? RED : GREY))},
                shapes: signalLabels(bars, dir, showSignals(inp))};
        }, {marks: true}),

    def('trend_magic', 'Trend magic (CCI and ATR)', 'Trend Magic', 'overlay',
        [len('cciLength', 20, 'CCI period'), len('atrLength', 5, 'ATR period'), mult('mult', 'ATR multiplier', 1)],
        [line('magic', 'Trend magic', BLUE, 2)],
        (bars, inp) => {
            const c = cci(bars, n(inp, 'cciLength'));
            const a = atr(bars, n(inp, 'atrLength'));
            const m = f(inp, 'mult');
            const out = blank(bars.length);
            let prev: number | null = null;
            bars.forEach((b, i) => {
                const cv = c[i];
                const av = a[i];
                if (cv === null || av === null) {
                    return;
                }
                const upT = b.low - av * m;
                const downT = b.high + av * m;
                const next: number = cv >= 0
                    ? (prev !== null && upT < prev ? prev : upT)
                    : (prev !== null && downT > prev ? prev : downT);
                out[i] = next;
                prev = next;
            });
            return {values: {magic: out}, colors: {magic: c.map((v) => (v === null ? null : v >= 0 ? BLUE : RED))}};
        }),

    def('nw_envelope', 'Nadaraya-Watson envelope (non-repainting)', 'NW Envelope', 'overlay',
        [src(), mult('bandwidth', 'Bandwidth', 8), mult('mult', 'Multiplier', 3), toggleSignals],
        [line('mid', 'Estimate', GREY), line('upper', 'Upper', RED, 2), line('lower', 'Lower', GREEN, 2)],
        (bars, inp) => {
            const x = s(bars, inp);
            const h = Math.max(1, f(inp, 'bandwidth'));
            const mid = kernel(x, h);
            const w = Math.max(2, Math.ceil(h * 5));
            const mae = sma(x.map((v, i) => (mid[i] === null ? null : Math.abs(v - (mid[i] as number)))), w)
                .map((v) => (v === null ? null : v * f(inp, 'mult')));
            const upper = mid.map((v, i) => (v === null || mae[i] === null ? null : v + (mae[i] as number)));
            const lower = mid.map((v, i) => (v === null || mae[i] === null ? null : v - (mae[i] as number)));
            const shapes: ITechShape[] = [];
            if (showSignals(inp)) {
                bars.forEach((b, i) => {
                    const u = upper[i];
                    const l = lower[i];
                    const pu = upper[i - 1];
                    const pl = lower[i - 1];
                    const pc = bars[i - 1]?.close;
                    if (pc === undefined || u === null || l === null || pu == null || pl == null) {
                        return;
                    }
                    if (pc >= pu && b.close < u) {
                        shapes.push({kind: 'label', i, price: b.high, text: 'Sell', color: RED, below: false});
                    } else if (pc <= pl && b.close > l) {
                        shapes.push({kind: 'label', i, price: b.low, text: 'Buy', color: GREEN, below: true});
                    }
                });
            }
            return {values: {mid, upper, lower}, shapes: shapes.slice(-MAX_SIGNALS)};
        }, {marks: true}),

    def('lr_channel', 'Linear regression channel', 'LR Channel', 'overlay',
        [src(), len('length', 100), mult('dev', 'Deviations', 2)],
        [],
        (bars, inp) => {
            const x = s(bars, inp);
            const k = Math.min(n(inp, 'length'), x.length);
            if (k < 2) {
                return {values: {}};
            }
            const start = x.length - k;
            let sx = 0;
            let sy = 0;
            let sxy = 0;
            let sxx = 0;
            for (let j = 0; j < k; j++) {
                sx += j;
                sy += x[start + j];
                sxy += j * x[start + j];
                sxx += j * j;
            }
            const slope = (k * sxy - sx * sy) / (k * sxx - sx * sx || 1);
            const a = (sy - slope * sx) / k;
            let dev = 0;
            for (let j = 0; j < k; j++) {
                dev += (x[start + j] - (a + slope * j)) ** 2;
            }
            const d = Math.sqrt(dev / k) * f(inp, 'dev');
            const p1 = a;
            const p2 = a + slope * (k - 1);
            const end = x.length - 1;
            return {values: {}, shapes: [
                {kind: 'line', i1: start, p1: p1 + d, i2: end, p2: p2 + d, color: RED, width: 1},
                {kind: 'line', i1: start, p1, i2: end, p2, color: GREY, width: 1, dashed: true},
                {kind: 'line', i1: start, p1: p1 - d, i2: end, p2: p2 - d, color: BLUE, width: 1},
            ]};
        }),

    def('t3', 'T3 moving average (Tillson)', 'T3', 'overlay', [src(), len('length', 5), mult('vfactor', 'Volume factor', 0.7)],
        [line('t3', 'T3', GREEN, 2)],
        (bars, inp) => {
            const v = t3(s(bars, inp), n(inp, 'length'), f(inp, 'vfactor'));
            return {values: {t3: v}, colors: {t3: slopeColors(v)}};
        }),

    def('kama', 'Kaufman adaptive moving average', 'KAMA', 'overlay',
        [src(), len('length', 10, 'Efficiency length'), len('fast', 2, 'Fast length'), len('slow', 30, 'Slow length')],
        [line('kama', 'KAMA', BLUE, 2)],
        (bars, inp) => {
            const v = kama(s(bars, inp), n(inp, 'length'), n(inp, 'fast'), n(inp, 'slow'));
            return {values: {kama: v}, colors: {kama: slopeColors(v, BLUE, ORANGE)}};
        }),

    def('ehlers_itl', 'Ehlers instantaneous trendline', 'iTrend', 'overlay', [src('hl2'), mult('alpha', 'Alpha', 0.07)],
        [line('it', 'Trendline', BLUE, 2), line('trigger', 'Trigger', ORANGE)],
        (bars, inp) => {
            const x = s(bars, inp);
            const a = f(inp, 'alpha');
            const it: number[] = [];
            x.forEach((v, i) => {
                it[i] = i < 7
                    ? (v + 2 * (x[i - 1] ?? v) + (x[i - 2] ?? v)) / 4
                    : (a - (a * a) / 4) * v + 0.5 * a * a * x[i - 1] - (a - 0.75 * a * a) * x[i - 2]
                        + 2 * (1 - a) * it[i - 1] - (1 - a) ** 2 * it[i - 2];
            });
            return {values: {it, trigger: it.map((v, i) => (i >= 2 ? 2 * v - it[i - 2] : null))}};
        }),

    // ---- Oscillators in their own pane ----

    def('squeeze_momentum', 'Squeeze momentum', 'SQZMOM', 'pane',
        [len('bbLength', 20, 'BB length'), mult('bbMult', 'BB multiplier', 2), len('kcLength', 20, 'KC length'),
            mult('kcMult', 'KC multiplier', 1.5)],
        [hist('mom', 'Momentum', GREEN), dots('sqz', 'Squeeze', GREY)],
        (bars, inp) => {
            const close = bars.map((b) => b.close);
            const bk = n(inp, 'bbLength');
            const kk = n(inp, 'kcLength');
            const basis = sma(close, bk);
            const dev = stdev(close, bk);
            const ma = sma(close, kk);
            const range = sma(trueRange(bars), kk);
            const hi = highest(bars.map((b) => b.high), kk);
            const lo = lowest(bars.map((b) => b.low), kk);
            const delta = close.map((c, i) => (hi[i] === null || lo[i] === null || ma[i] === null
                ? null : c - (((hi[i] as number) + (lo[i] as number)) / 2 + (ma[i] as number)) / 2));
            const mom = linreg(delta, kk);
            const sqzColor = close.map((_, i) => {
                if (basis[i] === null || dev[i] === null || ma[i] === null || range[i] === null) {
                    return null;
                }
                const bbW = f(inp, 'bbMult') * (dev[i] as number);
                const kcW = f(inp, 'kcMult') * (range[i] as number);
                if (bbW < kcW) {
                    return ORANGE;          // squeeze on: the bands are inside the channel
                }
                return bbW > kcW ? GREY : BLUE;
            });
            return {
                values: {mom, sqz: close.map((_, i) => (sqzColor[i] ? 0 : null))},
                colors: {
                    mom: mom.map((v, i) => {
                        if (v === null) {
                            return null;
                        }
                        const p = mom[i - 1] ?? v;
                        return v >= 0 ? (v > p ? LIME : GREEN) : (v < p ? RED : MAROON);
                    }),
                    sqz: sqzColor,
                },
            };
        }, {precision: 4}),

    def('wavetrend', 'WaveTrend oscillator', 'WT', 'pane',
        [len('channel', 10, 'Channel length'), len('average', 21, 'Average length')],
        [line('wt1', 'WT 1', GREEN), line('wt2', 'WT 2', RED), hist('diff', 'WT 1 − WT 2', 'rgba(41, 98, 255, 0.5)')],
        (bars, inp) => {
            const ap = bars.map((b) => (b.high + b.low + b.close) / 3);
            const k = n(inp, 'channel');
            const esa = ema(ap, k);
            const d = ema(ap.map((v, i) => (esa[i] === null ? null : Math.abs(v - (esa[i] as number)))), k);
            const ci = ap.map((v, i) => (esa[i] === null || !d[i] ? null : (v - (esa[i] as number)) / (0.015 * (d[i] as number))));
            const wt1 = ema(ci, n(inp, 'average'));
            const wt2 = sma(wt1, 4);
            return {values: {wt1, wt2, diff: wt1.map((v, i) => (v === null || wt2[i] === null ? null : v - (wt2[i] as number)))}};
        }, {precision: 2, levels: [level(60, 'Overbought 1'), level(53, 'Overbought 2'), level(0, 'Zero'),
            level(-53, 'Oversold 2'), level(-60, 'Oversold 1')]}),

    def('qqe', 'QQE (quantitative qualitative estimation)', 'QQE', 'pane',
        [len('rsiLength', 14, 'RSI length'), len('smoothing', 5, 'RSI smoothing'), mult('factor', 'QQE factor', 4.238)],
        [line('rsiMa', 'Smoothed RSI', BLUE, 2), line('trail', 'QQE line', ORANGE), hist('hist', 'RSI − 50', GREY)],
        (bars, inp) => {
            const k = n(inp, 'rsiLength');
            const rsiMa = ema(rsi(bars.map((b) => b.close), k), n(inp, 'smoothing'));
            const wilders = k * 2 - 1;
            const atrRsi = rsiMa.map((v, i) => (v === null || rsiMa[i - 1] == null ? null : Math.abs((rsiMa[i - 1] as number) - v)));
            const dar = ema(ema(atrRsi, wilders), wilders).map((v) => (v === null ? null : v * f(inp, 'factor')));
            const trail = blank(bars.length);
            let longBand = 0;
            let shortBand = 0;
            let trend = 0;
            let ready = false;
            rsiMa.forEach((r, i) => {
                const dv = dar[i];
                const pr = rsiMa[i - 1];
                if (r === null || dv === null || pr == null) {
                    return;
                }
                const newLong = r - dv;
                const newShort = r + dv;
                const lb: number = ready && pr > longBand && r > longBand ? Math.max(longBand, newLong) : newLong;
                const sb: number = ready && pr < shortBand && r < shortBand ? Math.min(shortBand, newShort) : newShort;
                if (ready && pr <= shortBand && r > shortBand) {
                    trend = 1;
                } else if (ready && pr >= longBand && r < longBand) {
                    trend = -1;
                }
                longBand = lb;
                shortBand = sb;
                ready = true;
                trail[i] = trend === 1 ? lb : sb;
            });
            const histo = rsiMa.map((v) => (v === null ? null : v - 50));
            return {values: {rsiMa, trail, hist: histo},
                colors: {hist: histo.map((v) => (v === null ? null : v >= 0 ? 'rgba(8, 153, 129, 0.5)' : 'rgba(242, 54, 69, 0.5)'))}};
        }, {precision: 2, levels: [level(70, 'Upper'), level(50, 'Middle'), level(30, 'Lower')]}),

    def('stc', 'Schaff trend cycle', 'STC', 'pane',
        [len('cycle', 10, 'Cycle length'), len('fast', 23, 'Fast length'), len('slow', 50, 'Slow length')],
        [line('stc', 'STC', GREEN, 2)],
        (bars, inp) => {
            const close = bars.map((b) => b.close);
            const fastE = ema(close, n(inp, 'fast'));
            const slowE = ema(close, n(inp, 'slow'));
            const macd = close.map((_, i) => (fastE[i] === null || slowE[i] === null ? null : (fastE[i] as number) - (slowE[i] as number)));
            const smooth = (v: IV): IV => {
                let prev: number | null = null;
                return v.map((x) => {
                    if (x === null) {
                        return prev;
                    }
                    prev = prev === null ? x : prev + 0.5 * (x - prev);
                    return prev;
                });
            };
            const k = n(inp, 'cycle');
            const stc = smooth(stochOf(smooth(stochOf(macd, k)), k));
            return {values: {stc}, colors: {stc: slopeColors(stc)}};
        }, {precision: 2, levels: [level(75, 'Upper'), level(25, 'Lower')]}),

    def('macd_4c', 'MACD 4 colours', 'MACD 4C', 'pane',
        [src(), len('fast', 12, 'Fast length'), len('slow', 26, 'Slow length'), len('signal', 9, 'Signal length')],
        [hist('macd', 'MACD', GREEN), line('signal', 'Signal', ORANGE)],
        (bars, inp) => {
            const x = s(bars, inp);
            const fe = ema(x, n(inp, 'fast'));
            const se = ema(x, n(inp, 'slow'));
            const macd = x.map((_, i) => (fe[i] === null || se[i] === null ? null : (fe[i] as number) - (se[i] as number)));
            return {
                values: {macd, signal: ema(macd, n(inp, 'signal'))},
                colors: {macd: macd.map((v, i) => {
                    if (v === null) {
                        return null;
                    }
                    const p = macd[i - 1] ?? v;
                    return v >= 0 ? (v > p ? LIME : GREEN) : (v < p ? RED : MAROON);
                })},
            };
        }, {precision: 4, levels: [level(0, 'Zero line')]}),

    def('wae', 'Waddah Attar explosion', 'WAE', 'pane',
        [len('sensitivity', 150, 'Sensitivity'), len('fast', 20, 'Fast EMA'), len('slow', 40, 'Slow EMA'),
            len('bbLength', 20, 'BB length'), mult('bbMult', 'BB multiplier', 2)],
        [hist('up', 'Trend up', GREEN), hist('down', 'Trend down', RED), line('explosion', 'Explosion line', ORANGE),
            line('dead', 'Dead zone', BLUE)],
        (bars, inp) => {
            const close = bars.map((b) => b.close);
            const fe = ema(close, n(inp, 'fast'));
            const se = ema(close, n(inp, 'slow'));
            const macd = close.map((_, i) => (fe[i] === null || se[i] === null ? null : (fe[i] as number) - (se[i] as number)));
            const t1 = macd.map((v, i) => (v === null || macd[i - 1] == null ? null : (v - (macd[i - 1] as number)) * f(inp, 'sensitivity')));
            const dev = stdev(close, n(inp, 'bbLength'));
            const explosion = dev.map((v) => (v === null ? null : 2 * f(inp, 'bbMult') * v));
            const dead = rma(trueRange(bars), 100).map((v) => (v === null ? null : v * 3.7));
            return {values: {
                up: t1.map((v) => (v === null ? null : v >= 0 ? v : 0)),
                down: t1.map((v) => (v === null ? null : v < 0 ? -v : 0)),
                explosion, dead,
            }};
        }, {precision: 4}),

    def('laguerre_rsi', 'Laguerre RSI', 'LRSI', 'pane', [src(), mult('gamma', 'Gamma', 0.5)],
        [line('lrsi', 'Laguerre RSI', PURPLE, 2)],
        (bars, inp) => {
            const g = Math.min(0.99, Math.max(0, f(inp, 'gamma')));
            let l0 = 0;
            let l1 = 0;
            let l2 = 0;
            let l3 = 0;
            const out = s(bars, inp).map((x, i) => {
                const p0 = l0;
                const p1 = l1;
                const p2 = l2;
                l0 = i ? (1 - g) * x + g * p0 : x;
                l1 = i ? -g * l0 + p0 + g * p1 : x;
                l2 = i ? -g * l1 + p1 + g * p2 : x;
                l3 = i ? -g * l2 + p2 + g * l3 : x;
                const cu = Math.max(0, l0 - l1) + Math.max(0, l1 - l2) + Math.max(0, l2 - l3);
                const cd = Math.max(0, l1 - l0) + Math.max(0, l2 - l1) + Math.max(0, l3 - l2);
                return i < 4 || cu + cd === 0 ? null : cu / (cu + cd);
            });
            return {values: {lrsi: out}};
        }, {precision: 2, levels: [level(0.8, 'Upper'), level(0.2, 'Lower')]}),

    def('ifish_rsi', 'Inverse Fisher transform on RSI', 'IFTRSI', 'pane',
        [len('rsiLength', 5, 'RSI length'), len('wmaLength', 9, 'Smoothing')],
        [line('ift', 'IFT RSI', BLUE, 2)],
        (bars, inp) => {
            const v1 = rsi(bars.map((b) => b.close), n(inp, 'rsiLength')).map((v) => (v === null ? null : 0.1 * (v - 50)));
            const v2 = wma(v1, n(inp, 'wmaLength'));
            return {values: {ift: v2.map((v) => (v === null ? null : Math.tanh(v)))}};
        }, {precision: 2, levels: [level(0.5, 'Upper'), level(0, 'Zero'), level(-0.5, 'Lower')]}),

    def('rvol_bars', 'Relative volume', 'RVOL', 'pane', [len('length', 20), mult('high', 'High volume above', 2)],
        [hist('rvol', 'Relative volume', GREY)],
        (bars, inp) => {
            const vol = bars.map((b) => b.volume);
            const avg = sma(vol, n(inp, 'length'));
            const rv = vol.map((v, i) => (avg[i] ? v / (avg[i] as number) : null));
            const hi = f(inp, 'high');
            return {values: {rvol: rv}, colors: {rvol: rv.map((v, i) => {
                if (v === null) {
                    return null;
                }
                const up = bars[i].close >= bars[i].open;
                if (v >= hi) {
                    return up ? GREEN : RED;
                }
                return up ? 'rgba(8, 153, 129, 0.4)' : 'rgba(242, 54, 69, 0.4)';
            })}};
        }, {precision: 2, levels: [level(1, 'Average')]}),
];
