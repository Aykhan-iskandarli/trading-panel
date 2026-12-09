import {atr, change, ema, highest, ISeriesValues, lowest, ma, rma, rsi, sma, source, stdev, trueRange} from './math';
import {IInputValue, ITechnicalDef} from './types';
import {
    bands, BLUE, f, GREEN, IPeriod, len, level, line, MA_TYPES, maDef, mult, n, ORANGE, periodKey, PURPLE, RED, s, src, stoch,
} from './builders';
import {MORE_TECHNICALS} from './more';
import {CONCEPT_TECHNICALS} from './concepts';
import {COMMUNITY_TECHNICALS} from './community';
import {IMaType} from './math';

export * from './types';
/**
 * TradingView's built-in indicators, computed here from the bars on the chart. Each definition has
 * its inputs (the "Inputs" tab), its plots (the "Style" tab), where it draws (over the candles, in
 * its own pane, or volume at the bottom of the candles) and its horizontal levels.
 */

export const TECHNICALS: ITechnicalDef[] = [
    {
        id: 'volume', name: 'Volume', short: 'Vol', placement: 'volume',
        inputs: [len('maLength', 20, 'MA length')],
        plots: [{key: 'vol', label: 'Volume', color: GREEN, kind: 'histogram'}, line('ma', 'Volume MA', BLUE)],
        compute: (bars, inp) => {
            const vol = bars.map((b) => b.volume);
            return {
                values: {vol, ma: sma(vol, n(inp, 'maLength'))},
                colors: {vol: bars.map((b) => (b.close >= b.open ? 'rgba(8, 153, 129, 0.5)' : 'rgba(242, 54, 69, 0.5)'))},
            };
        },
    },
    maDef('sma', 'Simple moving average', 'SMA', 'SMA', 9, BLUE),
    maDef('ema', 'Exponential moving average', 'EMA', 'EMA', 9, BLUE),
    maDef('wma', 'Weighted moving average', 'WMA', 'WMA', 9, BLUE),
    maDef('hma', 'Hull moving average', 'HMA', 'HMA', 9, '#FF9800'),
    {
        id: 'vwma', name: 'Volume weighted moving average', short: 'VWMA', placement: 'overlay',
        inputs: [len('length', 20), src()],
        plots: [line('ma', 'VWMA', BLUE)],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const pv = sma(s(bars, inp).map((v, i) => v * bars[i].volume), k);
            const vol = sma(bars.map((b) => b.volume), k);
            return {values: {ma: pv.map((v, i) => (v === null || !vol[i] ? null : v / (vol[i] as number)))}};
        },
    },
    {
        id: 'ma_ribbon', name: 'Moving average ribbon', short: 'MA Ribbon', placement: 'overlay',
        inputs: [
            {key: 'type', label: 'MA type', type: 'select', default: 'SMA', options: MA_TYPES},
            len('l1', 20, 'MA #1'), len('l2', 50, 'MA #2'), len('l3', 100, 'MA #3'), len('l4', 200, 'MA #4'), src(),
        ],
        plots: [line('m1', 'MA #1', '#F6C309'), line('m2', 'MA #2', '#FB9800'), line('m3', 'MA #3', '#FB6500'),
            line('m4', 'MA #4', '#F60C0C')],
        compute: (bars, inp) => {
            const v = s(bars, inp);
            const t = inp.type as IMaType;
            return {values: {m1: ma(v, n(inp, 'l1'), t), m2: ma(v, n(inp, 'l2'), t), m3: ma(v, n(inp, 'l3'), t), m4: ma(v, n(inp, 'l4'), t)}};
        },
    },
    {
        id: 'ema_cross', name: 'EMA cross', short: 'EMA Cross', placement: 'overlay',
        inputs: [len('fast', 9, 'Fast length'), len('slow', 21, 'Slow length'), src()],
        plots: [line('fast', 'Fast', '#F6C309'), line('slow', 'Slow', BLUE)],
        compute: (bars, inp) => ({values: {fast: ema(s(bars, inp), n(inp, 'fast')), slow: ema(s(bars, inp), n(inp, 'slow'))}}),
    },
    {
        id: 'bb', fills: [{key: 'bg', label: 'Background', from: 'upper', to: 'lower', color: 'rgba(33, 150, 243, 0.1)'}], name: 'Bollinger Bands', short: 'BB', placement: 'overlay',
        inputs: [len('length', 20), {key: 'maType', label: 'Basis MA type', type: 'select', default: 'SMA', options: MA_TYPES},
            src(), mult('mult', 'StdDev', 2)],
        plots: [line('basis', 'Basis', '#2962FF'), line('upper', 'Upper', '#F23645'), line('lower', 'Lower', '#089981')],
        compute: (bars, inp) => {
            const v = s(bars, inp);
            const k = n(inp, 'length');
            return {values: bands(ma(v, k, inp.maType as IMaType), stdev(v, k), f(inp, 'mult'))};
        },
    },
    {
        id: 'keltner', fills: [{key: 'bg', label: 'Background', from: 'upper', to: 'lower', color: 'rgba(33, 150, 243, 0.1)'}], name: 'Keltner channels', short: 'KC', placement: 'overlay',
        inputs: [len('length', 20), mult('mult', 'Multiplier', 2), src(), len('atrLength', 10, 'ATR length')],
        plots: [line('basis', 'Basis', BLUE), line('upper', 'Upper', BLUE), line('lower', 'Lower', BLUE)],
        compute: (bars, inp) =>
            ({values: bands(ema(s(bars, inp), n(inp, 'length')), atr(bars, n(inp, 'atrLength')), f(inp, 'mult'))}),
    },
    {
        id: 'donchian', fills: [{key: 'bg', label: 'Background', from: 'upper', to: 'lower', color: 'rgba(33, 150, 243, 0.1)'}], name: 'Donchian channels', short: 'DC', placement: 'overlay',
        inputs: [len('length', 20)],
        plots: [line('upper', 'Upper', BLUE), line('basis', 'Basis', '#FF6D00'), line('lower', 'Lower', BLUE)],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const upper = highest(bars.map((b) => b.high), k);
            const lower = lowest(bars.map((b) => b.low), k);
            return {values: {upper, lower, basis: upper.map((u, i) => (u === null || lower[i] === null ? null : (u + (lower[i] as number)) / 2))}};
        },
    },
    {
        id: 'envelope', fills: [{key: 'bg', label: 'Background', from: 'upper', to: 'lower', color: 'rgba(33, 150, 243, 0.1)'}], name: 'Envelope', short: 'Env', placement: 'overlay',
        inputs: [len('length', 20), mult('percent', 'Percent', 10), src(), {key: 'exp', label: 'Exponential', type: 'select', default: 'No', options: ['No', 'Yes']}],
        plots: [line('basis', 'Basis', '#FF6D00'), line('upper', 'Upper', BLUE), line('lower', 'Lower', BLUE)],
        compute: (bars, inp) => {
            const basis = inp.exp === 'Yes' ? ema(s(bars, inp), n(inp, 'length')) : sma(s(bars, inp), n(inp, 'length'));
            const k = f(inp, 'percent') / 100;
            return {values: {basis, upper: basis.map((b) => (b === null ? null : b * (1 + k))), lower: basis.map((b) => (b === null ? null : b * (1 - k)))}};
        },
    },
    {
        id: 'supertrend', name: 'Supertrend', short: 'Supertrend', placement: 'overlay',
        inputs: [len('atrLength', 10, 'ATR length'), mult('factor', 'Factor', 3)],
        plots: [{key: 'up', label: 'Up trend', color: GREEN, kind: 'line', width: 1}, {key: 'down', label: 'Down trend', color: RED, kind: 'line', width: 1}],
        compute: (bars, inp) => {
            const a = atr(bars, n(inp, 'atrLength'));
            const factor = f(inp, 'factor');
            const up: ISeriesValues = new Array(bars.length).fill(null);
            const down: ISeriesValues = new Array(bars.length).fill(null);
            let lowerBand = 0;
            let upperBand = 0;
            let dir = 1;
            let started = false;
            bars.forEach((b, i) => {
                const av = a[i];
                if (av === null) {
                    return;
                }
                const mid = (b.high + b.low) / 2;
                let lb = mid - factor * av;
                let ub = mid + factor * av;
                const prevClose = bars[i - 1]?.close ?? b.close;
                if (started) {
                    lb = lb > lowerBand || prevClose < lowerBand ? lb : lowerBand;
                    ub = ub < upperBand || prevClose > upperBand ? ub : upperBand;
                    if (dir === -1 && b.close > upperBand) {
                        dir = 1;
                    } else if (dir === 1 && b.close < lowerBand) {
                        dir = -1;
                    }
                }
                started = true;
                lowerBand = lb;
                upperBand = ub;
                if (dir === 1) {
                    up[i] = lb;
                } else {
                    down[i] = ub;
                }
            });
            return {values: {up, down}};
        },
    },
    {
        id: 'psar', name: 'Parabolic SAR', short: 'SAR', placement: 'overlay',
        inputs: [mult('start', 'Start', 0.02), mult('inc', 'Increment', 0.02), mult('max', 'Max value', 0.2)],
        plots: [{key: 'sar', label: 'SAR', color: BLUE, kind: 'dots'}],
        compute: (bars, inp) => {
            const out: ISeriesValues = new Array(bars.length).fill(null);
            if (bars.length < 2) {
                return {values: {sar: out}};
            }
            const start = f(inp, 'start');
            const inc = f(inp, 'inc');
            const max = f(inp, 'max');
            let long = bars[1].close >= bars[0].close;
            let af = start;
            let ep = long ? bars[0].high : bars[0].low;
            let sar = long ? bars[0].low : bars[0].high;
            for (let i = 1; i < bars.length; i += 1) {
                const b = bars[i];
                sar += af * (ep - sar);
                if (long) {
                    sar = Math.min(sar, bars[i - 1].low, bars[Math.max(0, i - 2)].low);
                    if (b.low < sar) {
                        long = false;
                        sar = ep;
                        ep = b.low;
                        af = start;
                    } else if (b.high > ep) {
                        ep = b.high;
                        af = Math.min(max, af + inc);
                    }
                } else {
                    sar = Math.max(sar, bars[i - 1].high, bars[Math.max(0, i - 2)].high);
                    if (b.high > sar) {
                        long = true;
                        sar = ep;
                        ep = b.high;
                        af = start;
                    } else if (b.low < ep) {
                        ep = b.low;
                        af = Math.min(max, af + inc);
                    }
                }
                out[i] = sar;
            }
            return {values: {sar: out}};
        },
    },
    {
        id: 'vwap', name: 'Volume weighted average price', short: 'VWAP', placement: 'overlay',
        inputs: [{key: 'anchor', label: 'Anchor period', type: 'select', default: 'Session', options: ['Session', 'Week', 'Month']}, src('hlc3')],
        plots: [line('vwap', 'VWAP', BLUE)],
        compute: (bars, inp) => {
            const period: IPeriod = inp.anchor === 'Week' ? 'week' : inp.anchor === 'Month' ? 'month' : 'day';
            const v = s(bars, inp);
            const out: ISeriesValues = [];
            let key = '';
            let pv = 0;
            let vol = 0;
            bars.forEach((b, i) => {
                const k = periodKey(b.time, period);
                if (k !== key) {
                    key = k;
                    pv = 0;
                    vol = 0;
                    if (i > 0) {
                        out.push(null);   // the line starts again with the period
                        pv += v[i] * b.volume;
                        vol += b.volume;
                        return;
                    }
                }
                pv += v[i] * b.volume;
                vol += b.volume;
                out.push(vol ? pv / vol : v[i]);
            });
            return {values: {vwap: out}};
        },
    },
    {
        id: 'ichimoku', fills: [{key: 'bg', label: 'Cloud', from: 'spanA', to: 'spanB', color: 'rgba(67, 160, 71, 0.12)', colorBelow: 'rgba(244, 67, 54, 0.12)'}], name: 'Ichimoku cloud', short: 'Ichimoku', placement: 'overlay',
        inputs: [len('conv', 9, 'Conversion line length'), len('base', 26, 'Base line length'),
            len('spanB', 52, 'Leading span B length'), len('lag', 26, 'Lagging span')],
        plots: [line('conv', 'Conversion line', BLUE), line('base', 'Base line', '#B71C1C'), line('lagging', 'Lagging span', '#43A047'),
            line('spanA', 'Leading span A', '#A5D6A7'), line('spanB', 'Leading span B', '#EF9A9A')],
        compute: (bars, inp) => {
            const high = bars.map((b) => b.high);
            const low = bars.map((b) => b.low);
            const donch = (k: number) => {
                const h = highest(high, k);
                const l = lowest(low, k);
                return h.map((x, i) => (x === null || l[i] === null ? null : (x + (l[i] as number)) / 2));
            };
            const conv = donch(n(inp, 'conv'));
            const base = donch(n(inp, 'base'));
            const spanBRaw = donch(n(inp, 'spanB'));
            const shift = n(inp, 'lag') - 1;
            const forward = (v: ISeriesValues) => v.map((_, i) => (i - shift >= 0 ? v[i - shift] : null));
            const spanA = forward(conv.map((c, i) => (c === null || base[i] === null ? null : (c + (base[i] as number)) / 2)));
            const lagging = bars.map((_, i) => bars[i + shift]?.close ?? null);
            return {values: {conv, base, lagging, spanA, spanB: forward(spanBRaw)}};
        },
    },
    {
        id: 'pivots', name: 'Pivot points standard', short: 'Pivots', placement: 'overlay',
        inputs: [{key: 'period', label: 'Pivots timeframe', type: 'select', default: 'Auto', options: ['Auto', 'Day', 'Week', 'Month']}],
        plots: [line('p', 'P', '#FB8C00'), line('r1', 'R1', '#FB8C00'), line('s1', 'S1', '#FB8C00'), line('r2', 'R2', '#FB8C00'),
            line('s2', 'S2', '#FB8C00'), line('r3', 'R3', '#FB8C00'), line('s3', 'S3', '#FB8C00')],
        compute: (bars, inp) => {
            const step = bars.length > 1 ? bars[bars.length - 1].time - bars[bars.length - 2].time : 3600;
            const auto: IPeriod = step <= 15 * 60 ? 'day' : step < 86400 ? 'week' : 'month';
            const period: IPeriod = inp.period === 'Day' ? 'day' : inp.period === 'Week' ? 'week' : inp.period === 'Month' ? 'month' : auto;
            const keys = ['p', 'r1', 's1', 'r2', 's2', 'r3', 's3'];
            const values: Record<string, ISeriesValues> = Object.fromEntries(keys.map((k) => [k, new Array(bars.length).fill(null)]));
            let key = '';
            let cur: {h: number; l: number; c: number} | null = null;
            let lv: number[] | null = null;
            bars.forEach((b, i) => {
                const k = periodKey(b.time, period);
                if (k !== key) {
                    if (cur) {
                        const p = (cur.h + cur.l + cur.c) / 3;
                        const r = cur.h - cur.l;
                        lv = [p, 2 * p - cur.l, 2 * p - cur.h, p + r, p - r, cur.h + 2 * (p - cur.l), cur.l - 2 * (cur.h - p)];
                    }
                    key = k;
                    cur = {h: b.high, l: b.low, c: b.close};
                    return;   // a gap between periods
                }
                if (cur) {
                    cur.h = Math.max(cur.h, b.high);
                    cur.l = Math.min(cur.l, b.low);
                    cur.c = b.close;
                }
                if (lv) {
                    keys.forEach((name, j) => {
                        values[name][i] = (lv as number[])[j];
                    });
                }
            });
            return {values};
        },
    },
    // ---- in their own pane ----
    {
        id: 'rsi', fills: [{key: 'bg', label: 'Background', from: 70, to: 30, color: 'rgba(126, 87, 194, 0.1)'}], name: 'Relative strength index', short: 'RSI', placement: 'pane', precision: 2,
        inputs: [len('length', 14), src(), len('maLength', 14, 'MA length')],
        plots: [line('rsi', 'RSI', PURPLE), line('ma', 'RSI-based MA', '#F7B924')],
        levels: [level(70, 'Upper band'), level(50, 'Middle band'), level(30, 'Lower band')],
        compute: (bars, inp) => {
            const r = rsi(s(bars, inp), n(inp, 'length'));
            return {values: {rsi: r, ma: sma(r, n(inp, 'maLength'))}};
        },
    },
    {
        id: 'macd', name: 'Moving average convergence divergence', short: 'MACD', placement: 'pane',
        inputs: [len('fast', 12, 'Fast length'), len('slow', 26, 'Slow length'), src(), len('signal', 9, 'Signal smoothing')],
        plots: [{key: 'hist', label: 'Histogram', color: '#26A69A', kind: 'histogram'}, line('macd', 'MACD', BLUE), line('signal', 'Signal', ORANGE)],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const v = s(bars, inp);
            const fast = ema(v, n(inp, 'fast'));
            const slow = ema(v, n(inp, 'slow'));
            const macd = fast.map((x, i) => (x === null || slow[i] === null ? null : x - (slow[i] as number)));
            const signal = ema(macd, n(inp, 'signal'));
            const hist = macd.map((m, i) => (m === null || signal[i] === null ? null : m - (signal[i] as number)));
            const colors = hist.map((h, i) => {
                if (h === null) {
                    return null;
                }
                const prev = hist[i - 1] ?? h;
                return h >= 0 ? (h >= prev ? '#26A69A' : '#B2DFDB') : (h <= prev ? '#FF5252' : '#FFCDD2');
            });
            return {values: {hist, macd, signal}, colors: {hist: colors}};
        },
    },
    {
        id: 'stoch', fills: [{key: 'bg', label: 'Background', from: 80, to: 20, color: 'rgba(33, 150, 243, 0.1)'}], name: 'Stochastic', short: 'Stoch', placement: 'pane', precision: 2,
        inputs: [len('k', 14, '%K length'), len('kSmooth', 1, '%K smoothing'), len('d', 3, '%D smoothing')],
        plots: [line('k', '%K', BLUE), line('d', '%D', ORANGE)],
        levels: [level(80, 'Upper band'), level(50, 'Middle band'), level(20, 'Lower band')],
        compute: (bars, inp) => {
            const k = sma(stoch(bars.map((b) => b.close), bars.map((b) => b.high), bars.map((b) => b.low), n(inp, 'k')), n(inp, 'kSmooth'));
            return {values: {k, d: sma(k, n(inp, 'd'))}};
        },
    },
    {
        id: 'stochrsi', fills: [{key: 'bg', label: 'Background', from: 80, to: 20, color: 'rgba(33, 150, 243, 0.1)'}], name: 'Stochastic RSI', short: 'Stoch RSI', placement: 'pane', precision: 2,
        inputs: [len('k', 3, 'K'), len('d', 3, 'D'), len('rsiLength', 14, 'RSI length'), len('stochLength', 14, 'Stochastic length'), src()],
        plots: [line('k', 'K', BLUE), line('d', 'D', ORANGE)],
        levels: [level(80, 'Upper band'), level(50, 'Middle band'), level(20, 'Lower band')],
        compute: (bars, inp) => {
            const r = rsi(s(bars, inp), n(inp, 'rsiLength'));
            const k = sma(stoch(r, r, r, n(inp, 'stochLength')), n(inp, 'k'));
            return {values: {k, d: sma(k, n(inp, 'd'))}};
        },
    },
    {
        id: 'atr', name: 'Average true range', short: 'ATR', placement: 'pane',
        inputs: [len('length', 14), {key: 'smoothing', label: 'Smoothing', type: 'select', default: 'RMA', options: ['RMA', 'SMA', 'EMA', 'WMA']}],
        plots: [line('atr', 'ATR', '#B71C1C')],
        compute: (bars, inp) => ({values: {atr: ma(trueRange(bars), n(inp, 'length'), inp.smoothing as IMaType)}}),
    },
    {
        id: 'adx', name: 'Average directional index', short: 'ADX', placement: 'pane', precision: 2,
        inputs: [len('smoothing', 14, 'ADX smoothing'), len('diLength', 14, 'DI length')],
        plots: [line('adx', 'ADX', '#FF5252'), line('plus', '+DI', BLUE), line('minus', '-DI', ORANGE)],
        compute: (bars, inp) => {
            const k = n(inp, 'diLength');
            const up = bars.map((b, i) => (i ? b.high - bars[i - 1].high : 0));
            const down = bars.map((b, i) => (i ? bars[i - 1].low - b.low : 0));
            const plusDm = up.map((u, i) => (u > down[i] && u > 0 ? u : 0));
            const minusDm = down.map((d, i) => (d > up[i] && d > 0 ? d : 0));
            const tr = rma(trueRange(bars), k);
            const plus = rma(plusDm, k).map((v, i) => (v === null || !tr[i] ? null : (100 * v) / (tr[i] as number)));
            const minus = rma(minusDm, k).map((v, i) => (v === null || !tr[i] ? null : (100 * v) / (tr[i] as number)));
            const dx = plus.map((p, i) => {
                const m = minus[i];
                return p === null || m === null ? null : p + m === 0 ? 0 : (100 * Math.abs(p - m)) / (p + m);
            });
            return {values: {adx: rma(dx, n(inp, 'smoothing')), plus, minus}};
        },
    },
    {
        id: 'cci', fills: [{key: 'bg', label: 'Background', from: 100, to: -100, color: 'rgba(33, 150, 243, 0.1)'}], name: 'Commodity channel index', short: 'CCI', placement: 'pane', precision: 2,
        inputs: [len('length', 20), src('hlc3')],
        plots: [line('cci', 'CCI', BLUE)],
        levels: [level(100, 'Upper band'), level(0, 'Middle band'), level(-100, 'Lower band')],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const v = s(bars, inp);
            const mean = sma(v, k);
            return {values: {cci: v.map((x, i) => {
                const m = mean[i];
                if (m === null) {
                    return null;
                }
                let dev = 0;
                for (let j = 0; j < k; j += 1) {
                    dev += Math.abs(v[i - j] - m);
                }
                dev /= k;
                return dev ? (x - m) / (0.015 * dev) : 0;
            })}};
        },
    },
    {
        id: 'willr', fills: [{key: 'bg', label: 'Background', from: -20, to: -80, color: 'rgba(126, 87, 194, 0.1)'}], name: 'Williams %R', short: '%R', placement: 'pane', precision: 2,
        inputs: [len('length', 14), src()],
        plots: [line('r', '%R', PURPLE)],
        levels: [level(-20, 'Upper band'), level(-50, 'Middle band'), level(-80, 'Lower band')],
        compute: (bars, inp) => {
            const st = stoch(s(bars, inp), bars.map((b) => b.high), bars.map((b) => b.low), n(inp, 'length'));
            return {values: {r: st.map((v) => (v === null ? null : v - 100))}};
        },
    },
    {
        id: 'mom', name: 'Momentum', short: 'Mom', placement: 'pane',
        inputs: [len('length', 10), src()],
        plots: [line('mom', 'Momentum', BLUE)],
        compute: (bars, inp) => ({values: {mom: change(s(bars, inp), n(inp, 'length'))}}),
    },
    {
        id: 'roc', name: 'Rate of change', short: 'ROC', placement: 'pane', precision: 2,
        inputs: [len('length', 9), src()],
        plots: [line('roc', 'ROC', BLUE)],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const v = s(bars, inp);
            const k = n(inp, 'length');
            return {values: {roc: v.map((x, i) => (i < k || !v[i - k] ? null : (100 * (x - v[i - k])) / v[i - k]))}};
        },
    },
    {
        id: 'obv', name: 'On balance volume', short: 'OBV', placement: 'pane', precision: 0,
        inputs: [],
        plots: [line('obv', 'OBV', BLUE)],
        compute: (bars) => {
            let acc = 0;
            return {values: {obv: bars.map((b, i) => {
                const prev = bars[i - 1]?.close;
                if (prev !== undefined) {
                    acc += b.close > prev ? b.volume : b.close < prev ? -b.volume : 0;
                }
                return acc;
            })}};
        },
    },
    {
        id: 'mfi', fills: [{key: 'bg', label: 'Background', from: 80, to: 20, color: 'rgba(126, 87, 194, 0.1)'}], name: 'Money flow index', short: 'MFI', placement: 'pane', precision: 2,
        inputs: [len('length', 14)],
        plots: [line('mfi', 'MF', PURPLE)],
        levels: [level(80, 'Overbought'), level(50, 'Middle band'), level(20, 'Oversold')],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const tp = source(bars, 'hlc3');
            const pos = tp.map((t, i) => (i && t > tp[i - 1] ? t * bars[i].volume : 0));
            const neg = tp.map((t, i) => (i && t < tp[i - 1] ? t * bars[i].volume : 0));
            const sp = sma(pos, k);
            const sn = sma(neg, k);
            return {values: {mfi: sp.map((p, i) => {
                const q = sn[i];
                return p === null || q === null ? null : q === 0 ? 100 : 100 - 100 / (1 + p / q);
            })}};
        },
    },
    {
        id: 'ao', name: 'Awesome oscillator', short: 'AO', placement: 'pane',
        inputs: [],
        plots: [{key: 'ao', label: 'AO', color: GREEN, kind: 'histogram'}],
        compute: (bars) => {
            const mid = source(bars, 'hl2');
            const fast = sma(mid, 5);
            const slow = sma(mid, 34);
            const ao = fast.map((x, i) => (x === null || slow[i] === null ? null : x - (slow[i] as number)));
            return {values: {ao}, colors: {ao: ao.map((v, i) => (v === null ? null : v >= (ao[i - 1] ?? v) ? GREEN : RED))}};
        },
    },
    {
        id: 'cmf', name: 'Chaikin money flow', short: 'CMF', placement: 'pane', precision: 3,
        inputs: [len('length', 20)],
        plots: [line('cmf', 'CMF', '#43A047')],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const mfv = bars.map((b) => (b.high === b.low ? 0 : (((b.close - b.low) - (b.high - b.close)) / (b.high - b.low)) * b.volume));
            const a = sma(mfv, k);
            const v = sma(bars.map((b) => b.volume), k);
            return {values: {cmf: a.map((x, i) => (x === null || !v[i] ? null : x / (v[i] as number)))}};
        },
    },
    {
        id: 'bbpb', name: 'Bollinger Bands %B', short: 'BB %B', placement: 'pane', precision: 2,
        inputs: [len('length', 20), src(), mult('mult', 'StdDev', 2)],
        plots: [line('pb', '%B', '#26A69A')],
        levels: [level(1, 'Upper band'), level(0, 'Lower band')],
        compute: (bars, inp) => {
            const v = s(bars, inp);
            const b = bands(sma(v, n(inp, 'length')), stdev(v, n(inp, 'length')), f(inp, 'mult'));
            return {values: {pb: v.map((x, i) => {
                const u = b.upper[i];
                const l = b.lower[i];
                return u === null || l === null || u === l ? null : (x - l) / (u - l);
            })}};
        },
    },
    {
        id: 'bbw', name: 'Bollinger BandWidth', short: 'BBW', placement: 'pane', precision: 2,
        inputs: [len('length', 20), src(), mult('mult', 'StdDev', 2)],
        plots: [line('bbw', 'Bandwidth', BLUE)],
        compute: (bars, inp) => {
            const v = s(bars, inp);
            const b = bands(sma(v, n(inp, 'length')), stdev(v, n(inp, 'length')), f(inp, 'mult'));
            return {values: {bbw: b.basis.map((m, i) => (m === null || !m || b.upper[i] === null ? null
                : (100 * ((b.upper[i] as number) - (b.lower[i] as number))) / m))}};
        },
    },
    {
        id: 'trix', name: 'TRIX', short: 'TRIX', placement: 'pane', precision: 3,
        inputs: [len('length', 18)],
        plots: [line('trix', 'TRIX', '#F23645')],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const log = bars.map((b) => Math.log(b.close));
            const e3 = ema(ema(ema(log, k), k), k);
            return {values: {trix: change(e3).map((v) => (v === null ? null : v * 10000))}};
        },
    },
    ...MORE_TECHNICALS,
    ...CONCEPT_TECHNICALS,
    ...COMMUNITY_TECHNICALS,
];

export const TECHNICAL_BY_ID = new Map(TECHNICALS.map((d) => [d.id, d]));

export const defaultInputs = (def: ITechnicalDef): Record<string, IInputValue> =>
    Object.fromEntries(def.inputs.map((i) => [i.key, i.default]));

// The legend title, as TradingView's: short name and the inputs ("RSI 14 close 14").
export const technicalTitle = (def: ITechnicalDef, inp: Record<string, IInputValue>): string =>
    [def.short, ...def.inputs.filter((i) => i.type !== 'bool').map((i) => inp[i.key] ?? i.default)].join(' ');
