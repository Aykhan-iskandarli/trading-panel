import {IBar} from '../../chart';

// One value per bar; null where the indicator has no value yet (warm-up) or a line breaks.
export type ISeriesValues = (number | null)[];

export type ISource = 'close' | 'open' | 'high' | 'low' | 'hl2' | 'hlc3' | 'ohlc4';

export const source = (bars: IBar[], s: ISource): number[] => bars.map((b) => {
    switch (s) {
        case 'open':
            return b.open;
        case 'high':
            return b.high;
        case 'low':
            return b.low;
        case 'hl2':
            return (b.high + b.low) / 2;
        case 'hlc3':
            return (b.high + b.low + b.close) / 3;
        case 'ohlc4':
            return (b.open + b.high + b.low + b.close) / 4;
        default:
            return b.close;
    }
});

const nz = (v: number | null | undefined): number => v ?? 0;

// Simple moving average over the values that exist (nulls at the start are skipped).
export const sma = (v: ISeriesValues, n: number): ISeriesValues => {
    const out: ISeriesValues = new Array(v.length).fill(null);
    let sum = 0;
    let count = 0;
    for (let i = 0; i < v.length; i += 1) {
        const x = v[i];
        if (x === null) {
            sum = 0;
            count = 0;
            continue;
        }
        sum += x;
        count += 1;
        if (count > n) {
            sum -= v[i - n] as number;
            count = n;
        }
        if (count === n) {
            out[i] = sum / n;
        }
    }
    return out;
};

// EMA seeded with the SMA of the first n values (TradingView's ta.ema).
export const ema = (v: ISeriesValues, n: number, alpha = 2 / (n + 1)): ISeriesValues => {
    const out: ISeriesValues = new Array(v.length).fill(null);
    let prev: number | null = null;
    let seed = 0;
    let count = 0;
    for (let i = 0; i < v.length; i += 1) {
        const x = v[i];
        if (x === null) {
            continue;
        }
        if (prev === null) {
            seed += x;
            count += 1;
            if (count === n) {
                prev = seed / n;
                out[i] = prev;
            }
            continue;
        }
        prev = alpha * x + (1 - alpha) * prev;
        out[i] = prev;
    }
    return out;
};

// Wilder's smoothing (ta.rma).
export const rma = (v: ISeriesValues, n: number): ISeriesValues => ema(v, n, 1 / n);

export const wma = (v: ISeriesValues, n: number): ISeriesValues => v.map((_, i) => {
    if (i < n - 1) {
        return null;
    }
    let sum = 0;
    let weights = 0;
    for (let k = 0; k < n; k += 1) {
        const x = v[i - k];
        if (x === null) {
            return null;
        }
        sum += x * (n - k);
        weights += n - k;
    }
    return sum / weights;
});

export const hma = (v: ISeriesValues, n: number): ISeriesValues => {
    const half = wma(v, Math.max(1, Math.round(n / 2)));
    const full = wma(v, n);
    const diff = half.map((h, i) => (h === null || full[i] === null ? null : 2 * h - (full[i] as number)));
    return wma(diff, Math.max(1, Math.round(Math.sqrt(n))));
};

export const stdev = (v: ISeriesValues, n: number): ISeriesValues => {
    const mean = sma(v, n);
    return v.map((_, i) => {
        const m = mean[i];
        if (m === null) {
            return null;
        }
        let sum = 0;
        for (let k = 0; k < n; k += 1) {
            sum += (nz(v[i - k]) - m) ** 2;
        }
        return Math.sqrt(sum / n);
    });
};

export const highest = (v: ISeriesValues, n: number): ISeriesValues => v.map((_, i) => {
    if (i < n - 1) {
        return null;
    }
    let best = -Infinity;
    for (let k = 0; k < n; k += 1) {
        best = Math.max(best, nz(v[i - k]));
    }
    return best;
});

export const lowest = (v: ISeriesValues, n: number): ISeriesValues => v.map((_, i) => {
    if (i < n - 1) {
        return null;
    }
    let best = Infinity;
    for (let k = 0; k < n; k += 1) {
        best = Math.min(best, nz(v[i - k]));
    }
    return best;
});

export const trueRange = (bars: IBar[]): number[] => bars.map((b, i) => {
    const prev = bars[i - 1]?.close;
    return prev === undefined ? b.high - b.low
        : Math.max(b.high - b.low, Math.abs(b.high - prev), Math.abs(b.low - prev));
});

export const atr = (bars: IBar[], n: number): ISeriesValues => rma(trueRange(bars), n);

export const change = (v: ISeriesValues, n = 1): ISeriesValues =>
    v.map((x, i) => (x === null || i < n || v[i - n] === null ? null : x - (v[i - n] as number)));

export const rsi = (v: ISeriesValues, n: number): ISeriesValues => {
    const d = change(v);
    const up = rma(d.map((x) => (x === null ? null : Math.max(x, 0))), n);
    const down = rma(d.map((x) => (x === null ? null : Math.max(-x, 0))), n);
    return up.map((u, i) => {
        const dn = down[i];
        if (u === null || dn === null) {
            return null;
        }
        return dn === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / dn);
    });
};

// Moving average by TradingView's type names.
export type IMaType = 'SMA' | 'EMA' | 'WMA' | 'RMA' | 'HMA';
export const ma = (v: ISeriesValues, n: number, type: IMaType): ISeriesValues => {
    switch (type) {
        case 'EMA':
            return ema(v, n);
        case 'WMA':
            return wma(v, n);
        case 'RMA':
            return rma(v, n);
        case 'HMA':
            return hma(v, n);
        default:
            return sma(v, n);
    }
};
