/**
 * Pine's ta.* functions, one bar at a time. Each call site of a script owns a state object (st):
 * it keeps the inputs it has seen, so ta.sma(close, 14) called in two places keeps two histories.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export type IState = Record<string, any>;

export const isNa = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v));
export const num = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'boolean' ? (v ? 1 : 0) : NaN);

const sub = (st: IState, key: string): IState => (st[key] ??= {});

// Records this bar's value (a second call within the same bar replaces it) and returns the history.
export const track = (st: IState, bar: number, v: number): number[] => {
    const h: number[] = (st.h ??= []);
    if (st.b === bar) {
        h[h.length - 1] = v;
    } else {
        h.push(v);
        st.b = bar;
        if (h.length > 5000) {
            h.splice(0, h.length - 5000);
        }
    }
    return h;
};

const windowOf = (h: number[], len: number): number[] | null => {
    if (len < 1 || h.length < len) {
        return null;
    }
    const w = h.slice(h.length - len);
    return w.some((x) => Number.isNaN(x)) ? null : w;
};

export const sma = (st: IState, bar: number, v: number, len: number): number => {
    const w = windowOf(track(st, bar, v), len);
    return w ? w.reduce((a, b) => a + b, 0) / len : NaN;
};

export const sum = (st: IState, bar: number, v: number, len: number): number => {
    const w = windowOf(track(st, bar, v), len);
    return w ? w.reduce((a, b) => a + b, 0) : NaN;
};

// EMA family: seeded with the SMA of the first values, as Pine's ta.ema / ta.rma.
const smoothed = (st: IState, bar: number, v: number, len: number, alpha: number): number => {
    const seed = sub(st, 'seed');
    const s = sma(seed, bar, v, len);
    if (st.pb !== bar) {
        st.pp = st.p;
        st.pb = bar;
    }
    const prev = st.pp;
    const out = prev === undefined || Number.isNaN(prev) ? s : alpha * v + (1 - alpha) * prev;
    st.p = out;
    return out;
};

export const ema = (st: IState, bar: number, v: number, len: number) => smoothed(st, bar, v, len, 2 / (len + 1));
export const rma = (st: IState, bar: number, v: number, len: number) => smoothed(st, bar, v, len, 1 / len);

export const wma = (st: IState, bar: number, v: number, len: number): number => {
    const w = windowOf(track(st, bar, v), len);
    if (!w) {
        return NaN;
    }
    let acc = 0;
    let norm = 0;
    w.forEach((x, i) => {
        acc += x * (i + 1);
        norm += i + 1;
    });
    return acc / norm;
};

export const hma = (st: IState, bar: number, v: number, len: number): number => {
    const a = wma(sub(st, 'a'), bar, v, Math.max(1, Math.floor(len / 2)));
    const b = wma(sub(st, 'b'), bar, v, len);
    return wma(sub(st, 'c'), bar, 2 * a - b, Math.max(1, Math.floor(Math.sqrt(len))));
};

export const vwma = (st: IState, bar: number, v: number, vol: number, len: number): number =>
    sma(sub(st, 'pv'), bar, v * vol, len) / sma(sub(st, 'v'), bar, vol, len);

export const swma = (st: IState, bar: number, v: number): number => {
    const w = windowOf(track(st, bar, v), 4);
    return w ? (w[0] + 2 * w[1] + 2 * w[2] + w[3]) / 6 : NaN;
};

export const alma = (st: IState, bar: number, v: number, len: number, offset: number, sigma: number): number => {
    const w = windowOf(track(st, bar, v), len);
    if (!w) {
        return NaN;
    }
    const m = offset * (len - 1);
    const s = len / sigma;
    let acc = 0;
    let norm = 0;
    w.forEach((x, i) => {
        const k = Math.exp(-((i - m) ** 2) / (2 * s * s));
        acc += x * k;
        norm += k;
    });
    return acc / norm;
};

export const stdev = (st: IState, bar: number, v: number, len: number, biased = true): number => {
    const w = windowOf(track(st, bar, v), len);
    if (!w) {
        return NaN;
    }
    const mean = w.reduce((a, b) => a + b, 0) / len;
    const sq = w.reduce((a, b) => a + (b - mean) ** 2, 0);
    return Math.sqrt(sq / (biased ? len : Math.max(1, len - 1)));
};

export const variance = (st: IState, bar: number, v: number, len: number, biased = true): number =>
    stdev(st, bar, v, len, biased) ** 2;

export const dev = (st: IState, bar: number, v: number, len: number): number => {
    const w = windowOf(track(st, bar, v), len);
    if (!w) {
        return NaN;
    }
    const mean = w.reduce((a, b) => a + b, 0) / len;
    return w.reduce((a, b) => a + Math.abs(b - mean), 0) / len;
};

export const median = (st: IState, bar: number, v: number, len: number): number => {
    const w = windowOf(track(st, bar, v), len);
    if (!w) {
        return NaN;
    }
    const s = [...w].sort((a, b) => a - b);
    const mid = Math.floor(len / 2);
    return len % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export const highest = (st: IState, bar: number, v: number, len: number): number => {
    const h = track(st, bar, v);
    if (h.length < len) {
        return NaN;
    }
    let m = -Infinity;
    for (let i = h.length - len; i < h.length; i++) {
        if (!Number.isNaN(h[i]) && h[i] > m) {
            m = h[i];
        }
    }
    return m === -Infinity ? NaN : m;
};

export const lowest = (st: IState, bar: number, v: number, len: number): number => {
    const h = track(st, bar, v);
    if (h.length < len) {
        return NaN;
    }
    let m = Infinity;
    for (let i = h.length - len; i < h.length; i++) {
        if (!Number.isNaN(h[i]) && h[i] < m) {
            m = h[i];
        }
    }
    return m === Infinity ? NaN : m;
};

// Offset (0 or negative) of the highest / lowest value within the window.
export const extremeBars = (st: IState, bar: number, v: number, len: number, high: boolean): number => {
    const h = track(st, bar, v);
    if (h.length < len) {
        return NaN;
    }
    let best = NaN;
    let at = 0;
    for (let k = 0; k < len; k++) {
        const x = h[h.length - 1 - k];
        if (!Number.isNaN(x) && (Number.isNaN(best) || (high ? x > best : x < best))) {
            best = x;
            at = -k;
        }
    }
    return Number.isNaN(best) ? NaN : at;
};

export const ago = (st: IState, bar: number, v: number, n: number): number => {
    const h = track(st, bar, v);
    const i = h.length - 1 - n;
    return i >= 0 ? h[i] : NaN;
};

export const change = (st: IState, bar: number, v: number, len = 1): number => v - ago(st, bar, v, len);

export const rsi = (st: IState, bar: number, v: number, len: number): number => {
    const d = change(sub(st, 'c'), bar, v, 1);
    const up = rma(sub(st, 'u'), bar, Number.isNaN(d) ? NaN : Math.max(d, 0), len);
    const down = rma(sub(st, 'd'), bar, Number.isNaN(d) ? NaN : Math.max(-d, 0), len);
    if (Number.isNaN(up) || Number.isNaN(down)) {
        return NaN;
    }
    if (down === 0) {
        return 100;
    }
    if (up === 0) {
        return 0;
    }
    return 100 - 100 / (1 + up / down);
};

export const crossover = (st: IState, bar: number, a: number, b: number): boolean => {
    const pa = ago(sub(st, 'a'), bar, a, 1);
    const pb = ago(sub(st, 'b'), bar, b, 1);
    return a > b && pa <= pb;
};

export const crossunder = (st: IState, bar: number, a: number, b: number): boolean => {
    const pa = ago(sub(st, 'a'), bar, a, 1);
    const pb = ago(sub(st, 'b'), bar, b, 1);
    return a < b && pa >= pb;
};

export const rising = (st: IState, bar: number, v: number, len: number): boolean => {
    const h = track(st, bar, v);
    if (h.length <= len) {
        return false;
    }
    for (let k = 1; k <= len; k++) {
        if (!(v > h[h.length - 1 - k])) {
            return false;
        }
    }
    return true;
};

export const falling = (st: IState, bar: number, v: number, len: number): boolean => {
    const h = track(st, bar, v);
    if (h.length <= len) {
        return false;
    }
    for (let k = 1; k <= len; k++) {
        if (!(v < h[h.length - 1 - k])) {
            return false;
        }
    }
    return true;
};

// The pivot found `right` bars ago (its value), or na.
export const pivot = (st: IState, bar: number, v: number, left: number, right: number, high: boolean): number => {
    const h = track(st, bar, v);
    const c = h.length - 1 - right;
    if (c - left < 0) {
        return NaN;
    }
    const x = h[c];
    if (Number.isNaN(x)) {
        return NaN;
    }
    for (let i = c - left; i <= c + right; i++) {
        if (i === c) {
            continue;
        }
        // left side may equal the pivot, right side must be strictly beyond it
        const y = h[i];
        const beaten = high ? (i < c ? y > x : y >= x) : (i < c ? y < x : y <= x);
        if (beaten) {
            return NaN;
        }
    }
    return x;
};

export const valuewhen = (st: IState, bar: number, cond: boolean, v: unknown, occurrence: number): unknown => {
    const list: unknown[] = (st.l ??= []);
    if (st.b !== bar) {
        st.b = bar;
        if (cond) {
            list.push(v);
            if (list.length > 500) {
                list.shift();
            }
        }
    }
    const i = list.length - 1 - occurrence;
    return i >= 0 ? list[i] : NaN;
};

export const barssince = (st: IState, bar: number, cond: boolean): number => {
    if (st.b !== bar) {
        st.b = bar;
        if (cond) {
            st.last = bar;
        }
    }
    return st.last === undefined ? NaN : bar - st.last;
};

export const cum = (st: IState, bar: number, v: number): number => {
    if (st.b !== bar) {
        st.prev = st.acc ?? 0;
        st.b = bar;
    }
    st.acc = st.prev + (Number.isNaN(v) ? 0 : v);
    return st.acc;
};

export const linreg = (st: IState, bar: number, v: number, len: number, offset: number): number => {
    const w = windowOf(track(st, bar, v), len);
    if (!w) {
        return NaN;
    }
    let sx = 0;
    let sy = 0;
    let sxy = 0;
    let sxx = 0;
    w.forEach((y, j) => {
        sx += j;
        sy += y;
        sxy += j * y;
        sxx += j * j;
    });
    const slope = (len * sxy - sx * sy) / (len * sxx - sx * sx || 1);
    const intercept = (sy - slope * sx) / len;
    return intercept + slope * (len - 1 - offset);
};

export const correlation = (st: IState, bar: number, a: number, b: number, len: number): number => {
    const wa = windowOf(track(sub(st, 'a'), bar, a), len);
    const wb = windowOf(track(sub(st, 'b'), bar, b), len);
    if (!wa || !wb) {
        return NaN;
    }
    const ma = wa.reduce((x, y) => x + y, 0) / len;
    const mb = wb.reduce((x, y) => x + y, 0) / len;
    let cov = 0;
    let va = 0;
    let vb = 0;
    for (let i = 0; i < len; i++) {
        cov += (wa[i] - ma) * (wb[i] - mb);
        va += (wa[i] - ma) ** 2;
        vb += (wb[i] - mb) ** 2;
    }
    return va && vb ? cov / Math.sqrt(va * vb) : NaN;
};

export const percentrank = (st: IState, bar: number, v: number, len: number): number => {
    const h = track(st, bar, v);
    if (h.length < len + 1) {
        return NaN;
    }
    let below = 0;
    for (let i = h.length - 1 - len; i < h.length - 1; i++) {
        if (h[i] <= v) {
            below++;
        }
    }
    return (below / len) * 100;
};

export const sar = (st: IState, bar: number, high: number, low: number, start: number, inc: number, max: number,
                    prevHigh: number, prevLow: number): number => {
    if (st.b === bar) {
        return st.out;
    }
    st.b = bar;
    if (st.trend === undefined) {
        if (Number.isNaN(prevHigh)) {
            st.out = NaN;
            return NaN;
        }
        st.trend = high >= prevHigh ? 1 : -1;
        st.ep = st.trend === 1 ? high : low;
        st.sar = st.trend === 1 ? prevLow : prevHigh;
        st.af = start;
    } else {
        let s = st.sar + st.af * (st.ep - st.sar);
        if (st.trend === 1) {
            s = Math.min(s, prevLow, st.pLow2 ?? prevLow);
            if (low < s) {
                st.trend = -1;
                s = st.ep;
                st.ep = low;
                st.af = start;
            } else if (high > st.ep) {
                st.ep = high;
                st.af = Math.min(max, st.af + inc);
            }
        } else {
            s = Math.max(s, prevHigh, st.pHigh2 ?? prevHigh);
            if (high > s) {
                st.trend = 1;
                s = st.ep;
                st.ep = high;
                st.af = start;
            } else if (low < st.ep) {
                st.ep = low;
                st.af = Math.min(max, st.af + inc);
            }
        }
        st.sar = s;
    }
    st.pLow2 = prevLow;
    st.pHigh2 = prevHigh;
    st.out = st.sar;
    return st.sar;
};
