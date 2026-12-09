import {IBar} from '../../chart';
import {atr} from './math';
import {IInputDef, IInputValue, ITechShape, ITechnicalDef} from './types';
import {len, n, periodKey} from './builders';

/**
 * Our own versions of the ideas the popular community scripts are built on (smart money concepts,
 * fair value gaps, order blocks, liquidity sweeps, sessions, levels, trendlines). Written from the
 * concepts, not from anyone's code.
 */

const BULL = '#089981';
const BEAR = '#F23645';
const alpha = (hex: string, a: number) => {
    const v = parseInt(hex.slice(1), 16);
    return `rgba(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}, ${a})`;
};
const toggle = (key: string, label: string, def = 'Yes'): IInputDef => ({key, label, type: 'bool', default: def});
const yes = (inp: Record<string, IInputValue>, key: string) => inp[key] !== 'No';

interface ISwing {
    i: number;
    p: number;
}

// Swing points confirmed `k` bars later (k bars on each side lower / higher).
const isPivot = (bars: IBar[], i: number, k: number, high: boolean): boolean => {
    if (i - k < 0 || i + k >= bars.length) {
        return false;
    }
    const v = high ? bars[i].high : bars[i].low;
    for (let j = i - k; j <= i + k; j += 1) {
        if (j !== i && (high ? bars[j].high > v : bars[j].low < v)) {
            return false;
        }
    }
    return true;
};

const swings = (bars: IBar[], k: number, high: boolean): ISwing[] => {
    const out: ISwing[] = [];
    for (let i = k; i < bars.length - k; i += 1) {
        if (isPivot(bars, i, k, high)) {
            out.push({i, p: high ? bars[i].high : bars[i].low});
        }
    }
    return out;
};

// ---- smart money concepts ----------------------------------------------------------------------

interface IZone {
    i1: number;
    top: number;
    bottom: number;
    bull: boolean;
    end: number | null;
}

const smc = (bars: IBar[], inp: Record<string, IInputValue>): ITechShape[] => {
    const k = n(inp, 'swing');
    const shapes: ITechShape[] = [];
    const zones: IZone[] = [];
    let lastHigh: (ISwing & {broken: boolean}) | null = null;
    let lastLow: (ISwing & {broken: boolean}) | null = null;
    let trend = 0;
    bars.forEach((b, i) => {
        const c = i - k;
        if (isPivot(bars, c, k, true)) {
            lastHigh = {i: c, p: bars[c].high, broken: false};
        }
        if (isPivot(bars, c, k, false)) {
            lastLow = {i: c, p: bars[c].low, broken: false};
        }
        const hi = lastHigh as (ISwing & {broken: boolean}) | null;
        const lo = lastLow as (ISwing & {broken: boolean}) | null;
        for (const [sw, bull] of [[hi, true], [lo, false]] as [(ISwing & {broken: boolean}) | null, boolean][]) {
            if (!sw || sw.broken || (bull ? b.close <= sw.p : b.close >= sw.p)) {
                continue;
            }
            sw.broken = true;
            const kind = (bull ? trend < 0 : trend > 0) ? 'CHoCH' : 'BOS';
            trend = bull ? 1 : -1;
            if (yes(inp, 'structure')) {
                shapes.push({kind: 'line', i1: sw.i, p1: sw.p, i2: i, p2: sw.p, color: bull ? BULL : BEAR, dashed: kind === 'BOS', text: kind});
            }
            // the order block: the last opposite candle before the move that broke the swing
            let ob = -1;
            for (let j = i - 1; j >= sw.i; j -= 1) {
                const down = bars[j].close < bars[j].open;
                if (bull ? down : !down) {
                    ob = j;
                    break;
                }
            }
            if (ob >= 0) {
                zones.push({i1: ob, top: bars[ob].high, bottom: bars[ob].low, bull, end: null});
            }
        }
        for (const z of zones) {
            if (z.end === null && z.i1 < i && (z.bull ? b.close < z.bottom : b.close > z.top)) {
                z.end = i;
            }
        }
    });
    if (yes(inp, 'orderBlocks')) {
        const count = n(inp, 'obCount');
        for (const bull of [true, false]) {
            zones.filter((z) => z.bull === bull && z.end === null).slice(-count).forEach((z) => {
                shapes.push({kind: 'box', i1: z.i1, i2: null, top: z.top, bottom: z.bottom, fill: alpha(bull ? '#2962FF' : BEAR, 0.18),
                    border: alpha(bull ? '#2962FF' : BEAR, 0.5), text: bull ? 'Bull OB' : 'Bear OB'});
            });
        }
    }
    if (yes(inp, 'fvg')) {
        shapes.push(...fvgShapes(bars, n(inp, 'fvgCount'), false));
    }
    if (yes(inp, 'equal')) {
        const a = atr(bars, 14);
        for (const high of [true, false]) {
            const list = swings(bars, 3, high);
            for (let j = 1; j < list.length; j += 1) {
                const tol = 0.1 * (a[list[j].i] ?? 0);
                if (Math.abs(list[j].p - list[j - 1].p) <= tol) {
                    shapes.push({kind: 'line', i1: list[j - 1].i, p1: list[j - 1].p, i2: list[j].i, p2: list[j].p,
                        color: high ? BEAR : BULL, dashed: true, text: high ? 'EQH' : 'EQL'});
                }
            }
        }
    }
    const hiS = lastHigh as ISwing | null;
    const loS = lastLow as ISwing | null;
    if (yes(inp, 'zones') && hiS && loS && hiS.p > loS.p) {
        const from = Math.min(hiS.i, loS.i);
        const range = hiS.p - loS.p;
        const mid = (hiS.p + loS.p) / 2;
        shapes.push({kind: 'box', i1: from, i2: null, top: hiS.p, bottom: hiS.p - range * 0.05, fill: alpha(BEAR, 0.15), text: 'Premium', textColor: BEAR});
        shapes.push({kind: 'box', i1: from, i2: null, top: mid + range * 0.025, bottom: mid - range * 0.025, fill: 'rgba(120, 123, 134, 0.15)', text: 'Equilibrium'});
        shapes.push({kind: 'box', i1: from, i2: null, top: loS.p + range * 0.05, bottom: loS.p, fill: alpha(BULL, 0.15), text: 'Discount', textColor: BULL});
    }
    return shapes;
};

// ---- fair value gaps -----------------------------------------------------------------------------

const fvgShapes = (bars: IBar[], count: number, ce: boolean): ITechShape[] => {
    const gaps: IZone[] = [];
    for (let i = 2; i < bars.length; i += 1) {
        const b = bars[i];
        for (const z of gaps) {
            if (z.end === null && (z.bull ? b.low <= z.bottom : b.high >= z.top)) {
                z.end = i;
            }
        }
        if (b.low > bars[i - 2].high) {
            gaps.push({i1: i - 1, top: b.low, bottom: bars[i - 2].high, bull: true, end: null});
        } else if (b.high < bars[i - 2].low) {
            gaps.push({i1: i - 1, top: bars[i - 2].low, bottom: b.high, bull: false, end: null});
        }
    }
    const shapes: ITechShape[] = [];
    for (const bull of [true, false]) {
        gaps.filter((z) => z.bull === bull && z.end === null).slice(-count).forEach((z) => {
            const color = bull ? BULL : BEAR;
            shapes.push({kind: 'box', i1: z.i1, i2: null, top: z.top, bottom: z.bottom, fill: alpha(color, 0.18), text: 'FVG', textColor: color});
            if (ce) {
                const mid = (z.top + z.bottom) / 2;
                shapes.push({kind: 'line', i1: z.i1, p1: mid, i2: null, p2: mid, color: alpha(color, 0.8), dashed: true});
            }
        });
    }
    return shapes;
};

// ---- New York time of a bar ----------------------------------------------------------------------

const nyHour = new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23'});
const hourCache = new Map<number, number>();
const nyMinutes = (t: number): number => {
    const h = Math.floor(t / 3600);
    let v = hourCache.get(h);
    if (v === undefined) {
        v = Number(nyHour.format(new Date(h * 3600 * 1000))) % 24;
        hourCache.set(h, v);
    }
    return v * 60 + Math.floor((t % 3600) / 60);
};

const SESSIONS = [
    {key: 'asia', label: 'Asia', from: 20 * 60, to: 24 * 60, color: '#2962FF'},
    {key: 'london', label: 'London', from: 2 * 60, to: 5 * 60, color: '#FF9800'},
    {key: 'nyam', label: 'NY AM', from: 7 * 60, to: 10 * 60, color: '#089981'},
    {key: 'nypm', label: 'NY PM', from: 13 * 60 + 30, to: 16 * 60, color: '#AB47BC'},
];

const sessionShapes = (bars: IBar[], inp: Record<string, IInputValue>): ITechShape[] => {
    const step = bars.length > 1 ? bars[bars.length - 1].time - bars[bars.length - 2].time : 3600;
    if (step > 3600) {
        return [];   // sessions are read on intraday charts up to 1h
    }
    const shapes: ITechShape[] = [];
    for (const s of SESSIONS.filter((x) => yes(inp, x.key))) {
        let start = -1;
        let hi = -Infinity;
        let lo = Infinity;
        const close = (end: number) => {
            if (start >= 0) {
                shapes.push({kind: 'box', i1: start, i2: end, top: hi, bottom: lo, fill: alpha(s.color, 0.1),
                    border: alpha(s.color, 0.6), text: s.label, textColor: s.color});
                if (yes(inp, 'levels')) {
                    shapes.push({kind: 'line', i1: end, p1: hi, i2: Math.min(bars.length - 1, end + 30), p2: hi, color: alpha(s.color, 0.7), dashed: true});
                    shapes.push({kind: 'line', i1: end, p1: lo, i2: Math.min(bars.length - 1, end + 30), p2: lo, color: alpha(s.color, 0.7), dashed: true});
                }
            }
            start = -1;
            hi = -Infinity;
            lo = Infinity;
        };
        bars.forEach((b, i) => {
            const m = nyMinutes(b.time);
            const inside = m >= s.from && m < s.to;
            if (inside && start >= 0 && b.time - bars[i - 1].time > 6 * 3600) {
                close(i - 1);
            }
            if (inside) {
                if (start < 0) {
                    start = i;
                }
                hi = Math.max(hi, b.high);
                lo = Math.min(lo, b.low);
            } else if (start >= 0) {
                close(i - 1);
            }
        });
        close(bars.length - 1);
    }
    return shapes;
};

// ---- liquidity sweeps ------------------------------------------------------------------------------

const sweepShapes = (bars: IBar[], inp: Record<string, IInputValue>): ITechShape[] => {
    const k = n(inp, 'swing');
    const life = n(inp, 'lookback');
    const shapes: ITechShape[] = [];
    const active: (ISwing & {high: boolean})[] = [];
    bars.forEach((b, i) => {
        const c = i - k;
        if (isPivot(bars, c, k, true)) {
            active.push({i: c, p: bars[c].high, high: true});
        }
        if (isPivot(bars, c, k, false)) {
            active.push({i: c, p: bars[c].low, high: false});
        }
        for (let j = active.length - 1; j >= 0; j -= 1) {
            const sw = active[j];
            if (i - sw.i > life) {
                active.splice(j, 1);
                continue;
            }
            if (i <= sw.i + k) {
                continue;
            }
            const took = sw.high ? b.high > sw.p : b.low < sw.p;
            if (!took) {
                continue;
            }
            active.splice(j, 1);
            const rejected = sw.high ? b.close < sw.p : b.close > sw.p;
            if (rejected) {
                const color = sw.high ? BEAR : BULL;
                shapes.push({kind: 'line', i1: sw.i, p1: sw.p, i2: i, p2: sw.p, color, dashed: true});
                shapes.push({kind: 'label', i, price: sw.high ? b.high : b.low, text: '$', color, below: !sw.high});
                if (yes(inp, 'zone')) {
                    const wickTop = sw.high ? b.high : Math.min(b.open, b.close);
                    const wickBottom = sw.high ? Math.max(b.open, b.close) : b.low;
                    shapes.push({kind: 'box', i1: i, i2: Math.min(bars.length - 1, i + 20), top: Math.max(wickTop, sw.p),
                        bottom: Math.min(wickBottom, sw.p), fill: alpha(color, 0.12)});
                }
            }
        }
    });
    return shapes;
};

// ---- support / resistance with breaks ----------------------------------------------------------------

const levelShapes = (bars: IBar[], inp: Record<string, IInputValue>): ITechShape[] => {
    const k = n(inp, 'swing');
    const count = n(inp, 'count');
    const levels: (ISwing & {high: boolean; end: number | null})[] = [];
    bars.forEach((b, i) => {
        const c = i - k;
        if (isPivot(bars, c, k, true)) {
            levels.push({i: c, p: bars[c].high, high: true, end: null});
        }
        if (isPivot(bars, c, k, false)) {
            levels.push({i: c, p: bars[c].low, high: false, end: null});
        }
        for (const l of levels) {
            if (l.end === null && i > l.i + k && (l.high ? b.close > l.p : b.close < l.p)) {
                l.end = i;
            }
        }
    });
    const shapes: ITechShape[] = [];
    for (const high of [true, false]) {
        const color = high ? BEAR : '#2962FF';
        levels.filter((l) => l.high === high && l.end === null).slice(-count).forEach((l) => {
            shapes.push({kind: 'line', i1: l.i, p1: l.p, i2: null, p2: l.p, color, width: 2});
        });
        if (yes(inp, 'breaks')) {
            levels.filter((l) => l.high === high && l.end !== null).slice(-count).forEach((l) => {
                shapes.push({kind: 'line', i1: l.i, p1: l.p, i2: l.end, p2: l.p, color: alpha(color, 0.5)});
                shapes.push({kind: 'label', i: l.end as number, price: l.p, text: 'B', color: high ? BULL : BEAR, below: high});
            });
        }
    }
    return shapes;
};

// ---- trendlines with breaks ------------------------------------------------------------------------------

const trendlineShapes = (bars: IBar[], inp: Record<string, IInputValue>): ITechShape[] => {
    const k = n(inp, 'swing');
    const keep = n(inp, 'count');
    const last = bars.length - 1;
    const shapes: ITechShape[] = [];
    for (const high of [true, false]) {
        const list = swings(bars, k, high);
        const lines: ITechShape[] = [];
        for (let j = 1; j < list.length; j += 1) {
            const a = list[j - 1];
            const b = list[j];
            // falling highs make resistance lines, rising lows support lines
            if (high ? b.p >= a.p : b.p <= a.p) {
                continue;
            }
            const slope = (b.p - a.p) / (b.i - a.i);
            const at = (i: number) => a.p + slope * (i - a.i);
            const nextStart = list[j + 1]?.i ?? last;
            let end = last;
            let broken = false;
            for (let i = b.i + k; i <= last; i += 1) {
                if (high ? bars[i].close > at(i) : bars[i].close < at(i)) {
                    end = i;
                    broken = true;
                    break;
                }
                if (i > nextStart + k) {
                    end = i;
                    break;
                }
            }
            const color = high ? BEAR : BULL;
            lines.push({kind: 'line', i1: a.i, p1: a.p, i2: end, p2: at(end), color, width: 2});
            if (broken) {
                lines.push({kind: 'label', i: end, price: high ? bars[end].low : bars[end].high, text: 'B', color: high ? BULL : BEAR, below: high});
            }
        }
        shapes.push(...lines.slice(-keep * 2));
    }
    return shapes;
};

// ---- previous day / week / month high and low -----------------------------------------------------------

const prevLevelShapes = (bars: IBar[], inp: Record<string, IInputValue>): ITechShape[] => {
    const shapes: ITechShape[] = [];
    const sets = [
        {key: 'day', period: 'day' as const, tag: 'D', color: '#2962FF'},
        {key: 'week', period: 'week' as const, tag: 'W', color: '#FF9800'},
        {key: 'month', period: 'month' as const, tag: 'M', color: '#AB47BC'},
    ];
    for (const s of sets.filter((x) => yes(inp, x.key))) {
        let key = '';
        let start = 0;
        let prev: {h: number; l: number} | null = null;
        let cur = {h: -Infinity, l: Infinity};
        const periods: {start: number; end: number; h: number; l: number}[] = [];
        bars.forEach((b, i) => {
            const pk = periodKey(b.time, s.period);
            if (pk !== key) {
                if (key) {
                    prev = {...cur};
                }
                key = pk;
                start = i;
                cur = {h: -Infinity, l: Infinity};
                if (prev) {
                    periods.push({start, end: i, h: (prev as {h: number}).h, l: (prev as {l: number}).l});
                }
            }
            cur.h = Math.max(cur.h, b.high);
            cur.l = Math.min(cur.l, b.low);
            if (periods.length) {
                periods[periods.length - 1].end = i;
            }
        });
        periods.slice(-n(inp, 'history')).forEach((p, idx, arr) => {
            const live = idx === arr.length - 1;
            shapes.push({kind: 'line', i1: p.start, p1: p.h, i2: live ? null : p.end, p2: p.h, color: s.color, dashed: !live, text: live ? `P${s.tag}H` : undefined});
            shapes.push({kind: 'line', i1: p.start, p1: p.l, i2: live ? null : p.end, p2: p.l, color: s.color, dashed: !live, text: live ? `P${s.tag}L` : undefined});
        });
    }
    return shapes;
};

const shapesDef = (id: string, name: string, short: string, inputs: IInputDef[],
                   build: (bars: IBar[], inp: Record<string, IInputValue>) => ITechShape[]): ITechnicalDef => ({
    id, name, short, placement: 'overlay', author: 'ZEN', inputs, plots: [],
    compute: (bars, inp) => ({values: {}, shapes: build(bars, inp)}),
});

export const CONCEPT_TECHNICALS: ITechnicalDef[] = [
    shapesDef('smc', 'Smart money concepts', 'SMC', [
        len('swing', 10, 'Swing length'), toggle('structure', 'Structure (BOS / CHoCH)'), toggle('orderBlocks', 'Order blocks'),
        len('obCount', 3, 'Order blocks shown'), toggle('fvg', 'Fair value gaps'), len('fvgCount', 5, 'Gaps shown'),
        toggle('equal', 'Equal highs / lows'), toggle('zones', 'Premium / discount zones'),
    ], smc),
    shapesDef('fvg', 'Fair value gaps', 'FVG', [len('count', 10, 'Gaps shown'), toggle('ce', 'CE (50%) line')],
        (bars, inp) => fvgShapes(bars, n(inp, 'count'), yes(inp, 'ce'))),
    shapesDef('order_blocks', 'Order blocks', 'OB', [len('swing', 10, 'Swing length'), len('obCount', 5, 'Order blocks shown')],
        (bars, inp) => smc(bars, {...inp, structure: 'No', orderBlocks: 'Yes', fvg: 'No', equal: 'No', zones: 'No'})),
    shapesDef('market_structure', 'Market structure (BOS / CHoCH)', 'MS', [len('swing', 10, 'Swing length')],
        (bars, inp) => smc(bars, {...inp, structure: 'Yes', orderBlocks: 'No', fvg: 'No', equal: 'No', zones: 'No'})),
    shapesDef('sweeps', 'Liquidity sweeps', 'Sweeps', [len('swing', 10, 'Swing length'), len('lookback', 300, 'Max bars of a swing'),
        toggle('zone', 'Sweep zone')], sweepShapes),
    shapesDef('killzones', 'Sessions and kill zones', 'Sessions', [toggle('asia', 'Asia 20:00–00:00 NY'),
        toggle('london', 'London 02:00–05:00 NY'), toggle('nyam', 'NY AM 07:00–10:00 NY'), toggle('nypm', 'NY PM 13:30–16:00 NY', 'No'),
        toggle('levels', 'Session high / low lines', 'No')], sessionShapes),
    shapesDef('sr_breaks', 'Support and resistance levels with breaks', 'S/R', [len('swing', 15, 'Swing length'),
        len('count', 4, 'Levels per side'), toggle('breaks', 'Show breaks')], levelShapes),
    shapesDef('trendlines', 'Trendlines with breaks', 'Trendlines', [len('swing', 14, 'Swing length'), len('count', 2, 'Lines per side')],
        trendlineShapes),
    shapesDef('prev_levels', 'Previous day / week / month high and low', 'Prev HL', [toggle('day', 'Previous day'),
        toggle('week', 'Previous week'), toggle('month', 'Previous month', 'No'), len('history', 1, 'Periods shown')], prevLevelShapes),
];

