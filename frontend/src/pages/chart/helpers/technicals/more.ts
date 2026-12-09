import {IBar} from '../../chart';
import {atr, change, ema, highest, ISeriesValues, lowest, rma, rsi, sma, source, stdev, trueRange, wma} from './math';
import {IInputValue, ITechnicalDef} from './types';
import {BLUE, f, GREEN, len, level, line, mult, n, ORANGE, PURPLE, RED, s, src, stoch} from './builders';

// The rest of TradingView's built-in list (moving averages, oscillators, volume, volatility, trend).

type IV = ISeriesValues;
const zip = (a: IV, b: IV, fn: (x: number, y: number) => number | null): IV =>
    a.map((x, i) => (x === null || b[i] === null ? null : fn(x, b[i] as number)));
const sum = (v: IV, k: number): IV => sma(v, k).map((x) => (x === null ? null : x * k));
const shift = (v: IV, k: number): IV => v.map((_, i) => (i - k >= 0 ? v[i - k] : null));
const hl = (bars: IBar[]) => ({high: bars.map((b) => b.high), low: bars.map((b) => b.low), close: bars.map((b) => b.close)});
const hist = (key: string, label: string, color: string) => ({key, label, color, kind: 'histogram' as const});
const dots = (key: string, label: string, color: string) => ({key, label, color, kind: 'dots' as const});
const upDown = (v: IV, up = GREEN, down = RED) => v.map((x, i) => (x === null ? null : x >= (v[i - 1] ?? x) ? up : down));
const signColors = (v: IV, up = GREEN, down = RED) => v.map((x) => (x === null ? null : x >= 0 ? up : down));

// Linear regression value at the last point of each window (ta.linreg).
const linreg = (v: IV, k: number, offset = 0): IV => v.map((_, i) => {
    if (i < k - 1) {
        return null;
    }
    let sx = 0;
    let sy = 0;
    let sxy = 0;
    let sxx = 0;
    for (let j = 0; j < k; j += 1) {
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
    const intercept = (sy - slope * sx) / k;
    return intercept + slope * (k - 1 - offset);
});

// Pearson correlation of the values with the bar index over each window.
const corrWithTime = (v: IV, k: number): IV => v.map((_, i) => {
    if (i < k - 1) {
        return null;
    }
    let sx = 0;
    let sy = 0;
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let j = 0; j < k; j += 1) {
        const y = v[i - k + 1 + j] ?? 0;
        sx += j;
        sy += y;
        sxy += j * y;
        sxx += j * j;
        syy += y * y;
    }
    const den = Math.sqrt((k * sxx - sx * sx) * (k * syy - sy * sy));
    return den ? (k * sxy - sx * sy) / den : 0;
});

const ad = (bars: IBar[]): number[] => {
    let acc = 0;
    return bars.map((b) => {
        acc += b.high === b.low ? 0 : (((b.close - b.low) - (b.high - b.close)) / (b.high - b.low)) * b.volume;
        return acc;
    });
};

const pivotsAt = (v: number[], left: number, right: number, high: boolean): IV => v.map((x, i) => {
    if (i < left || i + right >= v.length) {
        return null;
    }
    for (let j = i - left; j <= i + right; j += 1) {
        if (j !== i && (high ? v[j] > x : v[j] < x)) {
            return null;
        }
    }
    return x;
});

// A trailing stop that flips with the close (Volatility stop): one line per side.
const trailStop = (bars: IBar[], width: IV, k: number) => {
    const up: IV = new Array(bars.length).fill(null);
    const down: IV = new Array(bars.length).fill(null);
    let long = true;
    let stop: number | null = null;
    let extreme = bars[0]?.close ?? 0;
    bars.forEach((b, i) => {
        const w = width[i];
        if (w === null) {
            return;
        }
        if (stop === null) {
            extreme = b.close;
            stop = b.close - k * w;
        }
        extreme = long ? Math.max(extreme, b.close) : Math.min(extreme, b.close);
        const next = long ? Math.max(stop, extreme - k * w) : Math.min(stop, extreme + k * w);
        stop = next;
        if (long && b.close < stop) {
            long = false;
            extreme = b.close;
            stop = b.close + k * w;
        } else if (!long && b.close > stop) {
            long = true;
            extreme = b.close;
            stop = b.close - k * w;
        }
        (long ? up : down)[i] = stop;
    });
    return {up, down};
};

const ma3 = (id: string, name: string, short: string, def: number, fn: (v: IV, k: number) => IV, color = BLUE): ITechnicalDef => ({
    id, name, short, placement: 'overlay',
    inputs: [len('length', def), src()],
    plots: [line('ma', short, color)],
    compute: (bars, inp) => ({values: {ma: fn(s(bars, inp), n(inp, 'length'))}}),
});

const r = (inp: Record<string, IInputValue>, key: string) => n(inp, key);

const symbolInput = {key: 'symbol', label: 'Symbol', type: 'symbol' as const, default: ''};
const otherOf = (bars: IBar[], other?: (number | null)[]): IV => bars.map((_, i) => other?.[i] ?? null);

export const MORE_TECHNICALS: ITechnicalDef[] = [
    // ---- volume profile ----
    {
        id: 'vrvp', name: 'Visible range volume profile', short: 'VRVP', placement: 'overlay', profile: true,
        inputs: [len('rows', 24, 'Row size'), mult('valueArea', 'Value area volume %', 70), len('width', 30, 'Width (% of the box)'),
            {key: 'placement', label: 'Placement', type: 'select', default: 'Right', options: ['Right', 'Left']}],
        plots: [
            {key: 'up', label: 'Up volume', color: 'rgba(41, 98, 255, 0.3)', kind: 'profile'},
            {key: 'down', label: 'Down volume', color: 'rgba(251, 192, 45, 0.3)', kind: 'profile'},
            {key: 'vaUp', label: 'Value area up', color: 'rgba(41, 98, 255, 0.7)', kind: 'profile'},
            {key: 'vaDown', label: 'Value area down', color: 'rgba(251, 192, 45, 0.7)', kind: 'profile'},
            {key: 'poc', label: 'POC', color: '#F23645', kind: 'profile'},
        ],
        compute: () => ({values: {}}),
    },
    // ---- two symbols ----
    {
        id: 'corr', name: 'Correlation coefficient', short: 'CC', placement: 'pane', precision: 3,
        inputs: [symbolInput, len('length', 20), src()],
        plots: [line('cc', 'Correlation', BLUE)],
        levels: [level(1), level(0, 'Zero line'), level(-1)],
        compute: (bars, inp, other) => {
            const a = s(bars, inp);
            const b = otherOf(bars, other);
            const k = n(inp, 'length');
            return {values: {cc: a.map((_, i) => {
                if (i < k - 1) {
                    return null;
                }
                let sa = 0;
                let sb = 0;
                let sab = 0;
                let saa = 0;
                let sbb = 0;
                for (let j = i - k + 1; j <= i; j += 1) {
                    const y = b[j];
                    if (y === null) {
                        return null;
                    }
                    sa += a[j];
                    sb += y;
                    sab += a[j] * y;
                    saa += a[j] * a[j];
                    sbb += y * y;
                }
                const den = Math.sqrt((k * saa - sa * sa) * (k * sbb - sb * sb));
                return den ? (k * sab - sa * sb) / den : 0;
            })}};
        },
    },
    {
        id: 'ratio', name: 'Ratio', short: 'Ratio', placement: 'pane', precision: 5,
        inputs: [symbolInput, src()],
        plots: [line('ratio', 'Ratio', BLUE)],
        compute: (bars, inp, other) => ({values: {ratio: zip(s(bars, inp), otherOf(bars, other), (a, b) => (b ? a / b : null))}}),
    },
    {
        id: 'spread', name: 'Spread', short: 'Spread', placement: 'pane',
        inputs: [symbolInput, src()],
        plots: [line('spread', 'Spread', BLUE)],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp, other) => ({values: {spread: zip(s(bars, inp), otherOf(bars, other), (a, b) => a - b)}}),
    },
    // ---- moving averages and bands on the candles ----
    ma3('dema', 'Double EMA', 'DEMA', 9, (v, k) => {
        const e1 = ema(v, k);
        return zip(e1, ema(e1, k), (a, b) => 2 * a - b);
    }),
    ma3('tema', 'Triple EMA', 'TEMA', 9, (v, k) => {
        const e1 = ema(v, k);
        const e2 = ema(e1, k);
        const e3 = ema(e2, k);
        return e1.map((a, i) => (a === null || e2[i] === null || e3[i] === null ? null : 3 * a - 3 * (e2[i] as number) + (e3[i] as number)));
    }),
    ma3('smma', 'Smoothed moving average', 'SMMA', 7, (v, k) => rma(v, k), '#673AB7'),
    ma3('lsma', 'Least squares moving average', 'LSMA', 25, (v, k) => linreg(v, k)),
    {
        id: 'alma', name: 'Arnaud Legoux moving average', short: 'ALMA', placement: 'overlay',
        inputs: [len('length', 9), mult('offset', 'Offset', 0.85), mult('sigma', 'Sigma', 6), src()],
        plots: [line('ma', 'ALMA', BLUE)],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const m = f(inp, 'offset') * (k - 1);
            const sg = k / (f(inp, 'sigma') || 6);
            const v = s(bars, inp);
            const w = Array.from({length: k}, (_, j) => Math.exp(-((j - m) ** 2) / (2 * sg * sg)));
            const total = w.reduce((a, b) => a + b, 0);
            return {values: {ma: v.map((_, i) => (i < k - 1 ? null
                : w.reduce((acc, wj, j) => acc + wj * v[i - k + 1 + j], 0) / total))}};
        },
    },
    {
        id: 'mcginley', name: 'McGinley dynamic', short: 'McGinley', placement: 'overlay',
        inputs: [len('length', 14), src()],
        plots: [line('md', 'McGinley dynamic', BLUE)],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const v = s(bars, inp);
            const seed = ema(v, k);
            let prev: number | null = null;
            return {values: {md: v.map((x, i) => {
                if (prev === null) {
                    prev = seed[i];
                    return prev;
                }
                prev = prev + (x - prev) / (k * (x / prev) ** 4);
                return prev;
            })}};
        },
    },
    {
        id: 'ma_cross', name: 'MA cross', short: 'MA Cross', placement: 'overlay',
        inputs: [len('fast', 9, 'Short'), len('slow', 21, 'Long'), src()],
        plots: [line('fast', 'Short', GREEN), line('slow', 'Long', RED)],
        compute: (bars, inp) => ({values: {fast: sma(s(bars, inp), n(inp, 'fast')), slow: sma(s(bars, inp), n(inp, 'slow'))}}),
    },
    {
        id: 'ma_channel', name: 'Moving average channel', short: 'MAC', placement: 'overlay',
        inputs: [len('upper', 20, 'Upper length'), len('lower', 20, 'Lower length')],
        plots: [line('upper', 'Upper', BLUE), line('lower', 'Lower', ORANGE)],
        compute: (bars, inp) => {
            const x = hl(bars);
            return {values: {upper: sma(x.high, n(inp, 'upper')), lower: sma(x.low, n(inp, 'lower'))}};
        },
    },
    {
        id: 'guppy', name: 'Guppy multiple moving average', short: 'GMMA', placement: 'overlay',
        inputs: [src()],
        plots: [3, 5, 8, 10, 12, 15].map((k) => line(`s${k}`, `EMA ${k}`, '#00BCD4'))
            .concat([30, 35, 40, 45, 50, 60].map((k) => line(`l${k}`, `EMA ${k}`, '#F23645'))),
        compute: (bars, inp) => {
            const v = s(bars, inp);
            const values: Record<string, IV> = {};
            [3, 5, 8, 10, 12, 15].forEach((k) => {
                values[`s${k}`] = ema(v, k);
            });
            [30, 35, 40, 45, 50, 60].forEach((k) => {
                values[`l${k}`] = ema(v, k);
            });
            return {values};
        },
    },
    {
        id: 'alligator', name: 'Williams Alligator', short: 'Alligator', placement: 'overlay',
        inputs: [len('jaw', 13, 'Jaw length'), len('teeth', 8, 'Teeth length'), len('lips', 5, 'Lips length'),
            len('jawOff', 8, 'Jaw offset'), len('teethOff', 5, 'Teeth offset'), len('lipsOff', 3, 'Lips offset')],
        plots: [line('jaw', 'Jaw', '#2962FF'), line('teeth', 'Teeth', '#E91E63'), line('lips', 'Lips', '#66BB6A')],
        compute: (bars, inp) => {
            const mid = source(bars, 'hl2');
            return {values: {
                jaw: shift(rma(mid, r(inp, 'jaw')), r(inp, 'jawOff')),
                teeth: shift(rma(mid, r(inp, 'teeth')), r(inp, 'teethOff')),
                lips: shift(rma(mid, r(inp, 'lips')), r(inp, 'lipsOff')),
            }};
        },
    },
    {
        id: 'fractals', name: 'Williams fractals', short: 'Fractals', placement: 'overlay',
        inputs: [len('periods', 2, 'Periods')],
        plots: [dots('up', 'Up fractal', GREEN), dots('down', 'Down fractal', RED)],
        compute: (bars, inp) => {
            const k = n(inp, 'periods');
            const x = hl(bars);
            return {values: {up: pivotsAt(x.high, k, k, true), down: pivotsAt(x.low, k, k, false)}};
        },
    },
    {
        id: 'pivots_hl', name: 'Pivot points high low', short: 'Pivots HL', placement: 'overlay',
        inputs: [len('left', 10, 'Left bars'), len('right', 10, 'Right bars')],
        plots: [dots('high', 'Pivot high', RED), dots('low', 'Pivot low', GREEN)],
        compute: (bars, inp) => {
            const x = hl(bars);
            return {values: {high: pivotsAt(x.high, n(inp, 'left'), n(inp, 'right'), true),
                low: pivotsAt(x.low, n(inp, 'left'), n(inp, 'right'), false)}};
        },
    },
    {
        id: 'zigzag', name: 'Zig Zag', short: 'ZigZag', placement: 'overlay',
        inputs: [mult('deviation', 'Price deviation %', 5), len('depth', 10, 'Pivot legs')],
        plots: [line('zz', 'Zig Zag', '#FF9800', 2)],
        compute: (bars, inp) => {
            const dev = f(inp, 'deviation') / 100;
            const depth = n(inp, 'depth');
            const x = hl(bars);
            const highs = pivotsAt(x.high, depth, depth, true);
            const lows = pivotsAt(x.low, depth, depth, false);
            const points: {i: number; p: number; high: boolean}[] = [];
            bars.forEach((_, i) => {
                for (const [v, high] of [[highs[i], true], [lows[i], false]] as [number | null, boolean][]) {
                    if (v === null) {
                        continue;
                    }
                    const last = points[points.length - 1];
                    if (!last) {
                        points.push({i, p: v, high});
                    } else if (last.high === high) {
                        if (high ? v > last.p : v < last.p) {
                            points[points.length - 1] = {i, p: v, high};
                        }
                    } else if (Math.abs(v - last.p) / last.p >= dev) {
                        points.push({i, p: v, high});
                    }
                }
            });
            const zz: IV = new Array(bars.length).fill(null);
            for (let k = 1; k < points.length; k += 1) {
                const a = points[k - 1];
                const b = points[k];
                for (let i = a.i; i <= b.i; i += 1) {
                    zz[i] = a.p + ((b.p - a.p) * (i - a.i)) / (b.i - a.i || 1);
                }
            }
            return {values: {zz}};
        },
    },
    {
        id: 'chande_kroll', name: 'Chande Kroll stop', short: 'CKS', placement: 'overlay',
        inputs: [len('p', 10, 'P'), mult('x', 'X', 1), len('q', 9, 'Q')],
        plots: [line('short', 'Stop short', RED), line('long', 'Stop long', GREEN)],
        compute: (bars, inp) => {
            const p = n(inp, 'p');
            const a = atr(bars, p);
            const x = hl(bars);
            const firstHigh = zip(highest(x.high, p), a, (h, w) => h - f(inp, 'x') * w);
            const firstLow = zip(lowest(x.low, p), a, (l, w) => l + f(inp, 'x') * w);
            return {values: {short: highest(firstHigh, n(inp, 'q')), long: lowest(firstLow, n(inp, 'q'))}};
        },
    },
    {
        id: 'volatility_stop', name: 'Volatility stop', short: 'VStop', placement: 'overlay',
        inputs: [len('length', 20), mult('mult', 'Multiplier', 2)],
        plots: [{...dots('up', 'Up trend', GREEN)}, {...dots('down', 'Down trend', RED)}],
        compute: (bars, inp) => ({values: trailStop(bars, atr(bars, n(inp, 'length')), f(inp, 'mult'))}),
    },
    // ---- oscillators ----
    {
        id: 'ac', name: 'Accelerator oscillator', short: 'AC', placement: 'pane',
        inputs: [],
        plots: [hist('ac', 'AC', GREEN)],
        compute: (bars) => {
            const mid = source(bars, 'hl2');
            const ao = zip(sma(mid, 5), sma(mid, 34), (a, b) => a - b);
            const ac = zip(ao, sma(ao, 5), (a, b) => a - b);
            return {values: {ac}, colors: {ac: upDown(ac)}};
        },
    },
    {
        id: 'aroon', name: 'Aroon', short: 'Aroon', placement: 'pane', precision: 2,
        inputs: [len('length', 14)],
        plots: [line('up', 'Aroon up', ORANGE), line('down', 'Aroon down', BLUE)],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const since = (high: boolean) => bars.map((_, i) => {
                if (i < k) {
                    return null;
                }
                let best = i;
                for (let j = i - k; j <= i; j += 1) {
                    if (high ? bars[j].high >= bars[best].high : bars[j].low <= bars[best].low) {
                        best = j;
                    }
                }
                return (100 * (k - (i - best))) / k;
            });
            return {values: {up: since(true), down: since(false)}};
        },
    },
    {
        id: 'bop', name: 'Balance of power', short: 'BOP', placement: 'pane', precision: 3,
        inputs: [],
        plots: [line('bop', 'BOP', RED)],
        compute: (bars) => ({values: {bop: bars.map((b) => (b.high === b.low ? 0 : (b.close - b.open) / (b.high - b.low)))}}),
    },
    {
        id: 'bbpower', name: 'Bull bear power', short: 'BBP', placement: 'pane',
        inputs: [len('length', 13)],
        plots: [hist('bbp', 'BBPower', GREEN)],
        compute: (bars, inp) => {
            const e = ema(bars.map((b) => b.close), n(inp, 'length'));
            const bbp = e.map((m, i) => (m === null ? null : bars[i].high - m + bars[i].low - m));
            return {values: {bbp}, colors: {bbp: signColors(bbp)}};
        },
    },
    {
        id: 'cmo', name: 'Chande momentum oscillator', short: 'ChandeMO', placement: 'pane', precision: 2,
        inputs: [len('length', 9), src()],
        plots: [line('cmo', 'ChandeMO', BLUE)],
        levels: [level(50), level(0), level(-50)],
        compute: (bars, inp) => {
            const d = change(s(bars, inp));
            const k = n(inp, 'length');
            const up = sum(d.map((x) => (x === null ? 0 : Math.max(x, 0))), k);
            const dn = sum(d.map((x) => (x === null ? 0 : Math.max(-x, 0))), k);
            return {values: {cmo: zip(up, dn, (a, b) => (a + b ? (100 * (a - b)) / (a + b) : 0))}};
        },
    },
    {
        id: 'chop', name: 'Choppiness index', short: 'CHOP', placement: 'pane', precision: 2,
        inputs: [len('length', 14)],
        plots: [line('chop', 'CHOP', BLUE)],
        levels: [level(61.8, 'Upper band'), level(38.2, 'Lower band')],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const x = hl(bars);
            const tr = sum(trueRange(bars), k);
            const range = zip(highest(x.high, k), lowest(x.low, k), (h, l) => h - l);
            return {values: {chop: zip(tr, range, (t, rg) => (rg > 0 ? (100 * Math.log10(t / rg)) / Math.log10(k) : null))}};
        },
    },
    {
        id: 'crsi', fills: [{key: 'bg', label: 'Background', from: 70, to: 30, color: 'rgba(126, 87, 194, 0.1)'}], name: 'Connors RSI', short: 'CRSI', placement: 'pane', precision: 2,
        inputs: [len('rsi', 3, 'RSI length'), len('streak', 2, 'Up/down length'), len('rank', 100, 'ROC length')],
        plots: [line('crsi', 'CRSI', PURPLE)],
        levels: [level(70, 'Upper band'), level(30, 'Lower band')],
        compute: (bars, inp) => {
            const close = bars.map((b) => b.close);
            let st = 0;
            const streak = close.map((c, i) => {
                const p = close[i - 1];
                st = p === undefined || c === p ? 0 : c > p ? Math.max(st, 0) + 1 : Math.min(st, 0) - 1;
                return st;
            });
            const roc = change(close).map((d, i) => (d === null || !close[i - 1] ? null : (100 * d) / close[i - 1]));
            const k = n(inp, 'rank');
            const rank = roc.map((x, i) => {
                if (x === null || i < k) {
                    return null;
                }
                let below = 0;
                for (let j = i - k; j < i; j += 1) {
                    if ((roc[j] ?? Infinity) < x) {
                        below += 1;
                    }
                }
                return (100 * below) / k;
            });
            const a = rsi(close, n(inp, 'rsi'));
            const b = rsi(streak, n(inp, 'streak'));
            return {values: {crsi: a.map((x, i) => (x === null || b[i] === null || rank[i] === null ? null
                : (x + (b[i] as number) + (rank[i] as number)) / 3))}};
        },
    },
    {
        id: 'coppock', name: 'Coppock curve', short: 'Coppock', placement: 'pane', precision: 2,
        inputs: [len('wma', 10, 'WMA length'), len('long', 14, 'Long RoC length'), len('short', 11, 'Short RoC length')],
        plots: [line('c', 'Coppock curve', BLUE)],
        compute: (bars, inp) => {
            const close = bars.map((b) => b.close);
            const roc = (k: number): IV => close.map((c, i) => (i < k ? null : (100 * (c - close[i - k])) / close[i - k]));
            return {values: {c: wma(zip(roc(n(inp, 'long')), roc(n(inp, 'short')), (a, b) => a + b), n(inp, 'wma'))}};
        },
    },
    {
        id: 'dpo', name: 'Detrended price oscillator', short: 'DPO', placement: 'pane',
        inputs: [len('length', 21)],
        plots: [line('dpo', 'DPO', '#43A047')],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const back = Math.floor(k / 2) + 1;
            const m = sma(bars.map((b) => b.close), k);
            return {values: {dpo: bars.map((_, i) => (m[i] === null || i < back ? null : bars[i - back].close - (m[i] as number)))}};
        },
    },
    {
        id: 'eom', name: 'Ease of movement', short: 'EOM', placement: 'pane', precision: 3,
        inputs: [len('length', 14), {key: 'divisor', label: 'Divisor', type: 'int', default: 10000, min: 1}],
        plots: [line('eom', 'EOM', '#43A047')],
        compute: (bars, inp) => {
            const mid = source(bars, 'hl2');
            const raw = bars.map((b, i) => (i === 0 || !b.volume ? 0
                : (f(inp, 'divisor') * (mid[i] - mid[i - 1]) * (b.high - b.low)) / b.volume));
            return {values: {eom: sma(raw, n(inp, 'length'))}};
        },
    },
    {
        id: 'efi', name: 'Elder force index', short: 'EFI', placement: 'pane', precision: 0,
        inputs: [len('length', 13)],
        plots: [line('efi', 'EFI', RED)],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => ({values: {efi: ema(change(bars.map((b) => b.close)).map((d, i) => (d === null ? null : d * bars[i].volume)), n(inp, 'length'))}}),
    },
    {
        id: 'fisher', name: 'Fisher transform', short: 'Fisher', placement: 'pane', precision: 2,
        inputs: [len('length', 9)],
        plots: [line('fish', 'Fisher', BLUE), line('trigger', 'Trigger', ORANGE)],
        levels: [level(1.5), level(0.75), level(0), level(-0.75), level(-1.5)],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const mid = source(bars, 'hl2');
            const hh = highest(mid, k);
            const ll = lowest(mid, k);
            let value = 0;
            let fish = 0;
            const out: IV = mid.map((m, i) => {
                const h = hh[i];
                const l = ll[i];
                if (h === null || l === null) {
                    return null;
                }
                const x = h === l ? 0 : (m - l) / (h - l) - 0.5;
                value = Math.max(-0.999, Math.min(0.999, 0.66 * x + 0.67 * value));
                fish = 0.5 * Math.log((1 + value) / (1 - value)) + 0.5 * fish;
                return fish;
            });
            return {values: {fish: out, trigger: shift(out, 1)}};
        },
    },
    {
        id: 'hv', name: 'Historical volatility', short: 'HV', placement: 'pane', precision: 2,
        inputs: [len('length', 10)],
        plots: [line('hv', 'HV', BLUE)],
        compute: (bars, inp) => {
            const step = bars.length > 1 ? bars[bars.length - 1].time - bars[bars.length - 2].time : 86400;
            const perYear = step >= 86400 ? 365 / (step / 86400) : (365 * 86400) / step;
            const logs = bars.map((b, i) => (i ? Math.log(b.close / bars[i - 1].close) : null));
            return {values: {hv: stdev(logs, n(inp, 'length')).map((x) => (x === null ? null : 100 * x * Math.sqrt(perYear)))}};
        },
    },
    {
        id: 'kst', name: 'Know sure thing', short: 'KST', placement: 'pane', precision: 2,
        inputs: [len('signal', 9, 'Signal length')],
        plots: [line('kst', 'KST', '#089981'), line('sig', 'Signal', RED)],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const close = bars.map((b) => b.close);
            const roc = (k: number): IV => close.map((c, i) => (i < k ? null : (100 * (c - close[i - k])) / close[i - k]));
            const parts = [[10, 10, 1], [15, 10, 2], [20, 10, 3], [30, 15, 4]].map(([rk, sk, w]) => sma(roc(rk), sk).map((x) => (x === null ? null : x * w)));
            const kst = parts.reduce((acc, p) => zip(acc, p, (a, b) => a + b));
            return {values: {kst, sig: sma(kst, n(inp, 'signal'))}};
        },
    },
    {
        id: 'klinger', name: 'Klinger oscillator', short: 'KO', placement: 'pane', precision: 0,
        inputs: [len('fast', 34, 'Fast'), len('slow', 55, 'Slow'), len('signal', 13, 'Signal')],
        plots: [line('ko', 'Klinger oscillator', BLUE), line('sig', 'Signal', '#43A047')],
        compute: (bars, inp) => {
            const tp = source(bars, 'hlc3');
            const sv = bars.map((b, i) => (i && tp[i] >= tp[i - 1] ? b.volume : -b.volume));
            const ko = zip(ema(sv, n(inp, 'fast')), ema(sv, n(inp, 'slow')), (a, b) => a - b);
            return {values: {ko, sig: ema(ko, n(inp, 'signal'))}};
        },
    },
    {
        id: 'mass', name: 'Mass index', short: 'Mass', placement: 'pane', precision: 2,
        inputs: [len('length', 10)],
        plots: [line('mi', 'Mass index', BLUE)],
        compute: (bars, inp) => {
            const range = bars.map((b) => b.high - b.low);
            const e1 = ema(range, 9);
            const e2 = ema(e1, 9);
            return {values: {mi: sum(zip(e1, e2, (a, b) => (b ? a / b : null)), n(inp, 'length'))}};
        },
    },
    {
        id: 'ppo', name: 'Price oscillator', short: 'PPO', placement: 'pane', precision: 3,
        inputs: [len('fast', 10, 'Short length'), len('slow', 21, 'Long length'), src()],
        plots: [line('ppo', 'PPO', '#089981')],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const v = s(bars, inp);
            return {values: {ppo: zip(ema(v, n(inp, 'fast')), ema(v, n(inp, 'slow')), (a, b) => (b ? (100 * (a - b)) / b : null))}};
        },
    },
    {
        id: 'rvi', name: 'Relative vigor index', short: 'RVGI', placement: 'pane', precision: 3,
        inputs: [len('length', 10)],
        plots: [line('rvi', 'RVGI', '#089981'), line('sig', 'Signal', RED)],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const sym = (v: number[]) => v.map((x, i) => (i < 3 ? null : (x + 2 * v[i - 1] + 2 * v[i - 2] + v[i - 3]) / 6));
            const num = sum(sym(bars.map((b) => b.close - b.open)), k);
            const den = sum(sym(bars.map((b) => b.high - b.low)), k);
            const rvi = zip(num, den, (a, b) => (b ? a / b : null));
            const sig = rvi.map((x, i) => (i < 3 || x === null || rvi[i - 3] === null ? null
                : (x + 2 * (rvi[i - 1] as number) + 2 * (rvi[i - 2] as number) + (rvi[i - 3] as number)) / 6));
            return {values: {rvi, sig}};
        },
    },
    {
        id: 'rvol_index', fills: [{key: 'bg', label: 'Background', from: 80, to: 20, color: 'rgba(126, 87, 194, 0.1)'}], name: 'Relative volatility index', short: 'RVI', placement: 'pane', precision: 2,
        inputs: [len('stdev', 10, 'StdDev length'), len('length', 14, 'Smoothing length'), src()],
        plots: [line('rvi', 'RVI', PURPLE)],
        levels: [level(80, 'Upper band'), level(20, 'Lower band')],
        compute: (bars, inp) => {
            const v = s(bars, inp);
            const sd = stdev(v, n(inp, 'stdev'));
            const d = change(v);
            const k = n(inp, 'length');
            const up = ema(d.map((x, i) => (x === null || sd[i] === null ? null : x > 0 ? sd[i] : 0)), k);
            const dn = ema(d.map((x, i) => (x === null || sd[i] === null ? null : x <= 0 ? sd[i] : 0)), k);
            return {values: {rvi: zip(up, dn, (a, b) => (a + b ? (100 * a) / (a + b) : 50))}};
        },
    },
    {
        id: 'smi_ergodic', name: 'SMI ergodic indicator', short: 'SMII', placement: 'pane', precision: 3,
        inputs: [len('short', 5, 'Short length'), len('long', 20, 'Long length'), len('signal', 5, 'Signal length')],
        plots: [line('smi', 'Indicator', BLUE), line('sig', 'Signal', ORANGE)],
        compute: (bars, inp) => {
            const d = change(bars.map((b) => b.close));
            const num = ema(ema(d, n(inp, 'long')), n(inp, 'short'));
            const den = ema(ema(d.map((x) => (x === null ? null : Math.abs(x))), n(inp, 'long')), n(inp, 'short'));
            const smi = zip(num, den, (a, b) => (b ? a / b : 0));
            return {values: {smi, sig: ema(smi, n(inp, 'signal'))}};
        },
    },
    {
        id: 'smi', fills: [{key: 'bg', label: 'Background', from: 40, to: -40, color: 'rgba(33, 150, 243, 0.1)'}], name: 'Stochastic momentum index', short: 'SMI', placement: 'pane', precision: 2,
        inputs: [len('k', 10, '%K length'), len('d', 3, '%D length'), len('ema', 3, 'EMA length')],
        plots: [line('smi', 'SMI', BLUE), line('sig', 'SMI-based EMA', ORANGE)],
        levels: [level(40, 'Upper band'), level(-40, 'Lower band')],
        compute: (bars, inp) => {
            const k = n(inp, 'k');
            const d = n(inp, 'd');
            const x = hl(bars);
            const hh = highest(x.high, k);
            const ll = lowest(x.low, k);
            const rel = x.close.map((c, i) => (hh[i] === null || ll[i] === null ? null : c - ((hh[i] as number) + (ll[i] as number)) / 2));
            const range = zip(hh, ll, (h, l) => h - l);
            const num = ema(ema(rel, d), d);
            const den = ema(ema(range, d), d);
            const smi = zip(num, den, (a, b) => (b ? (200 * a) / b : 0));
            return {values: {smi, sig: ema(smi, n(inp, 'ema'))}};
        },
    },
    {
        id: 'tsi', name: 'True strength index', short: 'TSI', placement: 'pane', precision: 3,
        inputs: [len('long', 25, 'Long length'), len('short', 13, 'Short length'), len('signal', 13, 'Signal length')],
        plots: [line('tsi', 'True strength index', BLUE), line('sig', 'Signal', RED)],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const d = change(bars.map((b) => b.close));
            const ds = (v: IV) => ema(ema(v, n(inp, 'long')), n(inp, 'short'));
            const tsi = zip(ds(d), ds(d.map((x) => (x === null ? null : Math.abs(x)))), (a, b) => (b ? a / b : 0));
            return {values: {tsi, sig: ema(tsi, n(inp, 'signal'))}};
        },
    },
    {
        id: 'uo', name: 'Ultimate oscillator', short: 'UO', placement: 'pane', precision: 2,
        inputs: [len('fast', 7, 'Fast length'), len('middle', 14, 'Middle length'), len('slow', 28, 'Slow length')],
        plots: [line('uo', 'UO', RED)],
        compute: (bars, inp) => {
            const bp = bars.map((b, i) => b.close - Math.min(b.low, bars[i - 1]?.close ?? b.low));
            const tr = trueRange(bars);
            const avg = (k: number) => zip(sum(bp, k), sum(tr, k), (a, b) => (b ? a / b : 0));
            const a7 = avg(n(inp, 'fast'));
            const a14 = avg(n(inp, 'middle'));
            const a28 = avg(n(inp, 'slow'));
            return {values: {uo: a7.map((x, i) => (x === null || a14[i] === null || a28[i] === null ? null
                : (100 * (4 * x + 2 * (a14[i] as number) + (a28[i] as number))) / 7))}};
        },
    },
    {
        id: 'vortex', name: 'Vortex indicator', short: 'VI', placement: 'pane', precision: 3,
        inputs: [len('length', 14)],
        plots: [line('plus', 'VI +', BLUE), line('minus', 'VI -', RED)],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const vmp = bars.map((b, i) => (i ? Math.abs(b.high - bars[i - 1].low) : 0));
            const vmm = bars.map((b, i) => (i ? Math.abs(b.low - bars[i - 1].high) : 0));
            const tr = sum(trueRange(bars), k);
            return {values: {plus: zip(sum(vmp, k), tr, (a, b) => (b ? a / b : null)), minus: zip(sum(vmm, k), tr, (a, b) => (b ? a / b : null))}};
        },
    },
    {
        id: 'trend_strength', name: 'Trend strength index', short: 'Trend Strength', placement: 'pane', precision: 3,
        inputs: [len('length', 14), src()],
        plots: [line('tsi', 'Trend strength', BLUE)],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => ({values: {tsi: corrWithTime(s(bars, inp), n(inp, 'length'))}}),
    },
    {
        id: 'rci', name: 'Rank correlation index', short: 'RCI', placement: 'pane', precision: 2,
        inputs: [len('length', 10), src()],
        plots: [line('rci', 'RCI', BLUE)],
        levels: [level(80, 'Upper band'), level(-80, 'Lower band')],
        compute: (bars, inp) => {
            const k = n(inp, 'length');
            const v = s(bars, inp);
            return {values: {rci: v.map((_, i) => {
                if (i < k - 1) {
                    return null;
                }
                const win = v.slice(i - k + 1, i + 1);
                const order = win.map((x, j) => ({x, j})).sort((a, b) => b.x - a.x);
                let d2 = 0;
                order.forEach((o, rank) => {
                    d2 += ((k - 1 - o.j) - rank) ** 2;
                });
                return 100 * (1 - (6 * d2) / (k * (k * k - 1)));
            })}};
        },
    },
    {
        id: 'adr', name: 'Average day range', short: 'ADR', placement: 'pane',
        inputs: [len('length', 14)],
        plots: [line('adr', 'ADR', BLUE)],
        compute: (bars, inp) => ({values: {adr: sma(bars.map((b) => b.high - b.low), n(inp, 'length'))}}),
    },
    {
        id: 'stdev_ind', name: 'Standard deviation', short: 'StdDev', placement: 'pane',
        inputs: [len('length', 20), src()],
        plots: [line('sd', 'StdDev', BLUE)],
        compute: (bars, inp) => ({values: {sd: stdev(s(bars, inp), n(inp, 'length'))}}),
    },
    // ---- volume ----
    {
        id: 'ad', name: 'Accumulation/distribution', short: 'Accum/Dist', placement: 'pane', precision: 0,
        inputs: [],
        plots: [line('ad', 'Accumulation/distribution', '#999915')],
        compute: (bars) => ({values: {ad: ad(bars)}}),
    },
    {
        id: 'chaikin_osc', name: 'Chaikin oscillator', short: 'Chaikin Osc', placement: 'pane', precision: 0,
        inputs: [len('fast', 3, 'Fast length'), len('slow', 10, 'Slow length')],
        plots: [line('co', 'Chaikin oscillator', '#EC407A')],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const a = ad(bars);
            return {values: {co: zip(ema(a, n(inp, 'fast')), ema(a, n(inp, 'slow')), (x, y) => x - y)}};
        },
    },
    {
        id: 'netvol', name: 'Net volume', short: 'Net Vol', placement: 'pane', precision: 0,
        inputs: [],
        plots: [line('nv', 'Net volume', BLUE)],
        compute: (bars) => ({values: {nv: bars.map((b, i) => {
            const p = bars[i - 1]?.close;
            return p === undefined ? 0 : b.close > p ? b.volume : b.close < p ? -b.volume : 0;
        })}}),
    },
    {
        id: 'pvt', name: 'Price volume trend', short: 'PVT', placement: 'pane', precision: 0,
        inputs: [],
        plots: [line('pvt', 'PVT', BLUE)],
        compute: (bars) => {
            let acc = 0;
            return {values: {pvt: bars.map((b, i) => {
                const p = bars[i - 1]?.close;
                if (p) {
                    acc += ((b.close - p) / p) * b.volume;
                }
                return acc;
            })}};
        },
    },
    {
        id: 'vo', name: 'Volume oscillator', short: 'Volume Osc', placement: 'pane', precision: 2,
        inputs: [len('short', 5, 'Short length'), len('long', 10, 'Long length')],
        plots: [line('vo', 'Volume oscillator', BLUE)],
        levels: [level(0, 'Zero line')],
        compute: (bars, inp) => {
            const v = bars.map((b) => b.volume);
            return {values: {vo: zip(ema(v, n(inp, 'short')), ema(v, n(inp, 'long')), (a, b) => (b ? (100 * (a - b)) / b : null))}};
        },
    },
    {
        id: 'stoch_slow', fills: [{key: 'bg', label: 'Background', from: 80, to: 20, color: 'rgba(33, 150, 243, 0.1)'}], name: 'Stochastic (slow)', short: 'Stoch Slow', placement: 'pane', precision: 2,
        inputs: [len('k', 14, '%K length'), len('kSmooth', 3, '%K smoothing'), len('d', 3, '%D smoothing')],
        plots: [line('k', '%K', BLUE), line('d', '%D', ORANGE)],
        levels: [level(80, 'Upper band'), level(20, 'Lower band')],
        compute: (bars, inp) => {
            const x = hl(bars);
            const k = sma(stoch(x.close, x.high, x.low, n(inp, 'k')), n(inp, 'kSmooth'));
            return {values: {k, d: sma(k, n(inp, 'd'))}};
        },
    },
];
