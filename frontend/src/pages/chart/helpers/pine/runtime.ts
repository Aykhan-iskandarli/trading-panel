/* eslint-disable @typescript-eslint/no-explicit-any */
import {IBar} from '../../chart';
import {IPlotKind, ITechShape} from '../technicals/types';
import {IExpr, IStmt} from './ast';
import {PineError} from './lexer';
import * as S from './series';
import {isNa, num} from './series';

/**
 * Runs a parsed Pine script over the chart's bars, one bar at a time, the way TradingView does:
 * every variable is a series with history ("x[1]"), "var" keeps its value between bars, and every
 * call site of a ta.* function or user function keeps its own state.
 */

// ---- values ----

export interface IColor {
    r: number;
    g: number;
    b: number;
    a: number;      // 0..1 (Pine's transparency 0..100 is 1 - a)
}

class Tuple {
    constructor(public items: any[]) {
    }
}

class PArray {
    constructor(public items: any[]) {
    }
}

class PLabel {
    deleted = false;
    constructor(public x: number, public y: number, public text: string, public xloc: string, public yloc: string,
                public color: IColor | null, public style: string, public textColor: IColor | null, public size: string) {
    }
}

class PLine {
    deleted = false;
    constructor(public x1: number, public y1: number, public x2: number, public y2: number, public xloc: string,
                public extend: string, public color: IColor | null, public style: string, public width: number) {
    }
}

class PBox {
    deleted = false;
    constructor(public left: number, public top: number, public right: number, public bottom: number,
                public border: IColor | null, public bg: IColor | null, public extend: string, public xloc: string,
                public text: string, public textColor: IColor | null) {
    }
}

class Inert {
    // table.*, linefill.* ...: accepted and ignored
}

const hex = (s: string): IColor => ({
    r: parseInt(s.slice(1, 3), 16),
    g: parseInt(s.slice(3, 5), 16),
    b: parseInt(s.slice(5, 7), 16),
    a: s.length > 7 ? parseInt(s.slice(7, 9), 16) / 255 : 1,
});

const COLORS: Record<string, string> = {
    aqua: '#00BCD4', black: '#363A45', blue: '#2196F3', fuchsia: '#E040FB', gray: '#787B86', green: '#4CAF50',
    lime: '#00E676', maroon: '#880E4F', navy: '#311B92', olive: '#808000', orange: '#FF9800', purple: '#9C27B0',
    red: '#FF5252', silver: '#B2B5BE', teal: '#00897B', white: '#FFFFFF', yellow: '#FFEB3B',
};

export const css = (c: IColor | null | undefined): string | null =>
    c && typeof c === 'object' && 'r' in c ? `rgba(${c.r}, ${c.g}, ${c.b}, ${Math.round(c.a * 1000) / 1000})` : null;

const isColor = (v: any): v is IColor => v && typeof v === 'object' && 'r' in v && 'a' in v;
const withTransp = (c: IColor | null, transp: any): IColor | null =>
    c && !isNa(transp) && transp !== undefined ? {...c, a: Math.max(0, Math.min(1, 1 - num(transp) / 100))} : c;

const ENUM_PREFIXES = ['shape.', 'location.', 'size.', 'plot.style_', 'line.style_', 'label.style_', 'extend.', 'xloc.',
    'yloc.', 'position.', 'text.align_', 'text.wrap_', 'display.', 'format.', 'hline.style_', 'barmerge.', 'scale.',
    'input.', 'order.', 'adjustment.', 'font.', 'alert.', 'currency.', 'session.', 'plot.linestyle_', 'text.format_',
    'dividends.', 'earnings.', 'splits.', 'backadjustment.', 'settlement_as_close.'];

const SOURCES = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4', 'volume'];

// Old (v1-v4) names without namespaces.
const ALIASES: Record<string, string> = {study: 'indicator', security: 'request.security', tostring: 'str.tostring',
    tonumber: 'str.tonumber', timestamp: 'timestamp'};
for (const n of ['sma', 'ema', 'rma', 'wma', 'vwma', 'hma', 'alma', 'swma', 'linreg', 'stdev', 'variance', 'dev', 'median',
    'percentrank', 'correlation', 'highest', 'lowest', 'highestbars', 'lowestbars', 'change', 'mom', 'roc', 'rsi', 'cci',
    'stoch', 'atr', 'crossover', 'crossunder', 'cross', 'rising', 'falling', 'pivothigh', 'pivotlow', 'valuewhen',
    'barssince', 'cum', 'sar', 'wpr', 'mfi', 'tsi', 'cmo', 'vwap', 'macd', 'bb', 'bbw', 'kc', 'kcw', 'dmi', 'supertrend', 'range']) {
    ALIASES[n] = `ta.${n}`;
}
for (const n of ['abs', 'max', 'min', 'round', 'floor', 'ceil', 'sqrt', 'pow', 'log', 'log10', 'exp', 'sign', 'avg', 'sum',
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'toradians', 'todegrees', 'random']) {
    ALIASES[n] = `math.${n}`;
}

// ---- outputs ----

export interface IPinePlot {
    key: string;
    title: string;
    kind: IPlotKind;
    width: number;
    color: string;
    values: (number | null)[];
    colors: (string | null)[];
    hidden: boolean;
    offset: number;
}

export interface IPineFill {
    key: string;
    title: string;
    from: string | number;
    to: string | number;
    colors: (string | null)[];
}

export interface IPineHline {
    key: string;
    title: string;
    value: number;
    color: string;
}

export interface IPineInput {
    key: string;
    title: string;
    type: 'int' | 'float' | 'bool' | 'source' | 'string' | 'color' | 'other';
    def: number | string | boolean;
    options?: string[];
    min?: number;
    step?: number;
}

export interface IPineOptions {
    version: number;
    inputs?: Record<string, number | string>;
    mintick?: number;
    ticker?: string;
}

export interface IPineResult {
    title: string;
    short: string;
    overlay: boolean;
    precision?: number;
    inputs: IPineInput[];
    plots: IPinePlot[];
    fills: IPineFill[];
    hlines: IPineHline[];
    shapes: ITechShape[];
}

interface ICell {
    hist: any[];
    last: any;
    init: boolean;
    persist: boolean;
}

interface IBuiltin {
    p: string[];
    f: (a: any[], node: Extract<IExpr, {k: 'call'}>) => any;
    rest?: boolean;     // takes any number of arguments
}

class BreakSignal {
}

class ContinueSignal {
}

type ICallNode = Extract<IExpr, {k: 'call'}>;
type IFnStmt = Extract<IStmt, {k: 'fn'}>;

const NY = 'America/New_York';
const partsCache = new Map<number, Record<string, number>>();
const nyFmt = new Intl.DateTimeFormat('en-US', {timeZone: NY, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short', hourCycle: 'h23'});
const WEEKDAYS: Record<string, number> = {Sun: 1, Mon: 2, Tue: 3, Wed: 4, Thu: 5, Fri: 6, Sat: 7};

// Calendar parts of a moment (ms) in New York time, as Pine's exchange time functions.
const nyParts = (ms: number): Record<string, number> => {
    const hit = partsCache.get(ms);
    if (hit) {
        return hit;
    }
    const out: Record<string, number> = {};
    for (const p of nyFmt.formatToParts(new Date(ms))) {
        if (p.type === 'weekday') {
            out.dayofweek = WEEKDAYS[p.value] ?? 1;
        } else if (p.type !== 'literal') {
            out[p.type] = Number(p.value);
        }
    }
    if (partsCache.size > 50000) {
        partsCache.clear();
    }
    partsCache.set(ms, out);
    return out;
};

// New York wall time to UTC ms.
const nyToUtc = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0): number => {
    let guess = Date.UTC(y, mo - 1, d, h, mi, s);
    for (let k = 0; k < 3; k++) {
        const p = nyParts(guess);
        const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
        guess += Date.UTC(y, mo - 1, d, h, mi, s) - shown;
    }
    return guess;
};

const MAX_LOOP = 200000;

export class PineRuntime {
    private bar = 0;
    private ctx = '';
    private state = new Map<string, any>();
    private frames: Map<string, ICell>[] = [];
    private fns = new Map<string, IFnStmt[]>();
    private builtins: Record<string, IBuiltin>;
    private loops = 0;
    private depth = 0;
    private readonly times: number[];
    private readonly barMs: number;

    private title = 'Script';
    private short = '';
    private overlay = false;
    private precision: number | undefined;
    private maxLabels = 50;
    private maxLines = 50;
    private maxBoxes = 50;
    private inputs = new Map<string, IPineInput>();
    private plots = new Map<string, IPinePlot>();
    private fills = new Map<string, IPineFill>();
    private hlines = new Map<string, IPineHline>();
    private shapeMarks: ITechShape[] = [];
    private labels: PLabel[] = [];
    private lines: PLine[] = [];
    private boxes: PBox[] = [];

    constructor(private readonly prog: IStmt[], private readonly bars: IBar[], private readonly opts: IPineOptions) {
        this.times = bars.map((b) => b.time * 1000);
        const gaps = this.times.slice(1, 200).map((t, i) => t - this.times[i]).filter((g) => g > 0).sort((a, b) => a - b);
        this.barMs = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 60000;
        this.builtins = this.makeBuiltins();
    }

    run(): IPineResult {
        for (const st of this.prog) {
            if (st.k === 'fn') {
                const list = this.fns.get(st.name) ?? [];
                list.push(st);
                this.fns.set(st.name, list);
            }
        }
        for (let i = 0; i < this.bars.length; i++) {
            this.bar = i;
            this.frames = [new Map()];
            this.ctx = '';
            this.loops = 0;
            this.execList(this.prog.filter((s) => s.k !== 'fn'));
        }
        return this.result();
    }

    // ---- results ----

    private result(): IPineResult {
        const n = this.bars.length;
        for (const p of this.plots.values()) {
            if (p.offset) {
                const shift = (arr: any[]) => Array.from({length: n}, (_, i) => arr[i - p.offset] ?? null);
                p.values = shift(p.values);
                p.colors = shift(p.colors);
            }
            for (let i = 0; i < n; i++) {
                if (p.values[i] === undefined) {
                    p.values[i] = null;
                }
                if (p.colors[i] === undefined) {
                    p.colors[i] = null;
                }
            }
        }
        const shapes: ITechShape[] = [...this.shapeMarks];
        const idx = (x: number, xloc: string) => (xloc === 'xloc.bar_time' ? this.indexOfTime(x) : x);
        for (const b of this.boxes) {
            if (b.deleted) {
                continue;
            }
            shapes.push({kind: 'box', i1: idx(b.left, b.xloc), i2: b.extend === 'extend.right' || b.extend === 'extend.both'
                ? null : idx(b.right, b.xloc), top: b.top, bottom: b.bottom, fill: css(b.bg) ?? 'transparent',
            border: css(b.border) ?? undefined, text: b.text || undefined, textColor: css(b.textColor) ?? undefined});
        }
        for (const l of this.lines) {
            if (l.deleted || !css(l.color)) {
                continue;
            }
            const right = l.extend === 'extend.right' || l.extend === 'extend.both';
            shapes.push({kind: 'line', i1: idx(l.x1, l.xloc), p1: l.y1, i2: right && l.y1 === l.y2 ? null : idx(l.x2, l.xloc),
                p2: l.y2, color: css(l.color) as string, width: l.width,
                dashed: l.style === 'line.style_dashed' || l.style === 'line.style_dotted'});
        }
        for (const l of this.labels) {
            if (l.deleted) {
                continue;
            }
            const i = idx(l.x, l.xloc);
            const bar = this.bars[Math.max(0, Math.min(n - 1, Math.round(i)))];
            const price = l.yloc === 'yloc.abovebar' ? bar.high : l.yloc === 'yloc.belowbar' ? bar.low : l.y;
            const up = l.style === 'label.style_label_up' || l.yloc === 'yloc.belowbar';
            const bubble = l.style !== 'label.style_none' && !!css(l.color);
            shapes.push({kind: 'label', i, price, text: l.text, color: (bubble ? css(l.color) : css(l.textColor)) ?? '#B2B5BE',
                below: up, bubble, textColor: css(l.textColor) ?? '#FFFFFF', size: l.size});
        }
        return {
            title: this.title,
            short: this.short || this.title,
            overlay: this.overlay,
            precision: this.precision,
            inputs: [...this.inputs.values()],
            plots: [...this.plots.values()],
            fills: [...this.fills.values()],
            hlines: [...this.hlines.values()],
            shapes,
        };
    }

    private indexOfTime(ms: number): number {
        const t = this.times;
        if (!t.length) {
            return 0;
        }
        if (ms >= t[t.length - 1]) {
            return t.length - 1 + (ms - t[t.length - 1]) / this.barMs;
        }
        let lo = 0;
        let hi = t.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (t[mid] <= ms) {
                lo = mid;
            } else {
                hi = mid - 1;
            }
        }
        return lo;
    }

    // ---- statements ----

    private execList(list: IStmt[]): any {
        let last: any = NaN;
        for (const s of list) {
            last = this.exec(s);
        }
        return last;
    }

    private scoped(list: IStmt[]): any {
        this.frames.push(new Map());
        try {
            return this.execList(list);
        } finally {
            this.frames.pop();
        }
    }

    private cell(key: string, persist = false): ICell {
        let c = this.state.get(key) as ICell | undefined;
        if (!c) {
            c = {hist: [], last: NaN, init: false, persist};
            this.state.set(key, c);
        }
        return c;
    }

    private write(c: ICell, v: any) {
        c.hist[this.bar] = v;
        c.last = v;
    }

    private find(name: string): ICell | undefined {
        for (let i = this.frames.length - 1; i >= 0; i--) {
            const c = this.frames[i].get(name);
            if (c) {
                return c;
            }
        }
        return undefined;
    }

    private bind(name: string, c: ICell) {
        this.frames[this.frames.length - 1].set(name, c);
    }

    private exec(s: IStmt): any {
        switch (s.k) {
            case 'decl': {
                const c = this.cell(`${this.ctx}:${s.id}`, s.mode !== null);
                let v: any;
                if (c.persist && c.init) {
                    v = c.last;
                } else {
                    v = this.eval(s.init);
                    c.init = true;
                }
                if (v instanceof Tuple) {
                    throw new PineError('A function returning several values needs [a, b] = ...', s.line);
                }
                this.write(c, v);
                this.bind(s.name, c);
                return v;
            }
            case 'tdecl': {
                const v = this.eval(s.init);
                const items = v instanceof Tuple ? v.items : Array.isArray(v) ? v : [v];
                s.names.forEach((name, i) => {
                    const c = this.cell(`${this.ctx}:${s.id}:${i}`);
                    this.write(c, items[i] ?? NaN);
                    if (name !== '_') {
                        this.bind(name, c);
                    }
                });
                return v;
            }
            case 'assign': {
                const c = this.find(s.name);
                if (!c) {
                    throw new PineError(`Undeclared variable '${s.name}'`, s.line);
                }
                const cur = c.hist[this.bar] !== undefined ? c.hist[this.bar] : c.last;
                const val = this.eval(s.value);
                const v = s.op === ':=' ? val : this.binary(s.op[0], cur, val);
                this.write(c, v);
                return v;
            }
            case 'expr':
                return this.eval(s.e);
            case 'if':
                if (this.truthy(this.eval(s.cond))) {
                    return this.scoped(s.then);
                }
                return s.else ? this.scoped(s.else) : NaN;
            case 'for': {
                const from = num(this.eval(s.from));
                const to = num(this.eval(s.to));
                if (Number.isNaN(from) || Number.isNaN(to)) {
                    return NaN;
                }
                const by = s.by ? Math.abs(num(this.eval(s.by))) || 1 : 1;
                const step = to >= from ? by : -by;
                let last: any = NaN;
                for (let i = from; step > 0 ? i <= to : i >= to; i += step) {
                    if (++this.loops > MAX_LOOP) {
                        throw new PineError('Loop takes too long');
                    }
                    this.frames.push(new Map());
                    const c = this.cell(`${this.ctx}:for${s.id}`);
                    this.write(c, i);
                    this.bind(s.name, c);
                    try {
                        last = this.execList(s.body);
                    } catch (e) {
                        if (e instanceof BreakSignal) {
                            break;
                        }
                        if (!(e instanceof ContinueSignal)) {
                            throw e;
                        }
                    } finally {
                        this.frames.pop();
                    }
                }
                return last;
            }
            case 'forin': {
                const arr = this.eval(s.arr);
                const items = arr instanceof PArray ? [...arr.items] : [];
                let last: any = NaN;
                for (let i = 0; i < items.length; i++) {
                    if (++this.loops > MAX_LOOP) {
                        throw new PineError('Loop takes too long');
                    }
                    this.frames.push(new Map());
                    const c = this.cell(`${this.ctx}:in${s.id}`);
                    this.write(c, items[i]);
                    this.bind(s.item, c);
                    if (s.index) {
                        const ci = this.cell(`${this.ctx}:ix${s.id}`);
                        this.write(ci, i);
                        this.bind(s.index, ci);
                    }
                    try {
                        last = this.execList(s.body);
                    } catch (e) {
                        if (e instanceof BreakSignal) {
                            break;
                        }
                        if (!(e instanceof ContinueSignal)) {
                            throw e;
                        }
                    } finally {
                        this.frames.pop();
                    }
                }
                return last;
            }
            case 'while': {
                let last: any = NaN;
                while (this.truthy(this.eval(s.cond))) {
                    if (++this.loops > MAX_LOOP) {
                        throw new PineError('Loop takes too long');
                    }
                    try {
                        last = this.scoped(s.body);
                    } catch (e) {
                        if (e instanceof BreakSignal) {
                            break;
                        }
                        if (!(e instanceof ContinueSignal)) {
                            throw e;
                        }
                    }
                }
                return last;
            }
            case 'switch': {
                const subject = s.subject ? this.eval(s.subject) : undefined;
                for (const c of s.cases) {
                    if (c.cond === null) {
                        return this.scoped(c.body);
                    }
                    const v = this.eval(c.cond);
                    if (s.subject ? this.equal(subject, v) : this.truthy(v)) {
                        return this.scoped(c.body);
                    }
                }
                return NaN;
            }
            case 'break':
                throw new BreakSignal();
            case 'continue':
                throw new ContinueSignal();
            default:
                return NaN;
        }
    }

    // ---- expressions ----

    private truthy(v: any): boolean {
        if (typeof v === 'boolean') {
            return v;
        }
        if (typeof v === 'number') {
            return !Number.isNaN(v) && v !== 0;
        }
        return v !== null && v !== undefined && v !== '';
    }

    private equal(a: any, b: any): boolean {
        if (isColor(a) && isColor(b)) {
            return css(a) === css(b);
        }
        return a === b;
    }

    private binary(op: string, l: any, r: any): any {
        switch (op) {
            case '+':
                if (typeof l === 'string' || typeof r === 'string') {
                    return `${isNa(l) ? '' : l}${isNa(r) ? '' : r}`;
                }
                return num(l) + num(r);
            case '-':
                return num(l) - num(r);
            case '*':
                return num(l) * num(r);
            case '/': {
                const d = num(r);
                return d === 0 ? NaN : num(l) / d;
            }
            case '%': {
                const d = num(r);
                return d === 0 ? NaN : num(l) % d;
            }
            case '==':
                return this.equal(l, r);
            case '!=':
                return !this.equal(l, r) && !(isNa(l) && isNa(r));
            case '<':
                return num(l) < num(r);
            case '>':
                return num(l) > num(r);
            case '<=':
                return num(l) <= num(r);
            case '>=':
                return num(l) >= num(r);
            default:
                throw new PineError(`Unknown operator ${op}`);
        }
    }

    eval(e: IExpr): any {
        switch (e.k) {
            case 'num':
                return e.v;
            case 'str':
                return e.v;
            case 'bool':
                return e.v;
            case 'color':
                return hex(e.v);
            case 'na':
                return NaN;
            case 'id':
                return this.name(e.name, e.line);
            case 'tern':
                return this.truthy(this.eval(e.c)) ? this.eval(e.a) : this.eval(e.b);
            case 'un': {
                const v = this.eval(e.e);
                if (e.op === 'not') {
                    return !this.truthy(v);
                }
                return e.op === '-' ? -num(v) : num(v);
            }
            case 'bin':
                if (e.op === 'and') {
                    return this.truthy(this.eval(e.l)) && this.truthy(this.eval(e.r));
                }
                if (e.op === 'or') {
                    return this.truthy(this.eval(e.l)) || this.truthy(this.eval(e.r));
                }
                return this.binary(e.op, this.eval(e.l), this.eval(e.r));
            case 'tuple':
                return new Tuple(e.items.map((x) => this.eval(x)));
            case 'block':
                return this.exec(e.stmt);
            case 'idx':
                return this.history(e);
            case 'call':
                return this.call(e);
            default:
                return NaN;
        }
    }

    private barValue(name: string, i: number): number {
        const b = this.bars[i];
        if (!b) {
            return NaN;
        }
        switch (name) {
            case 'open':
                return b.open;
            case 'high':
                return b.high;
            case 'low':
                return b.low;
            case 'close':
                return b.close;
            case 'volume':
                return b.volume;
            case 'hl2':
                return (b.high + b.low) / 2;
            case 'hlc3':
                return (b.high + b.low + b.close) / 3;
            case 'ohlc4':
                return (b.open + b.high + b.low + b.close) / 4;
            case 'hlcc4':
                return (b.high + b.low + 2 * b.close) / 4;
            case 'time':
                return this.times[i];
            case 'time_close':
                return this.times[i] + this.barMs;
            case 'bar_index':
                return i;
            default:
                return NaN;
        }
    }

    private static BAR_SERIES = new Set(['open', 'high', 'low', 'close', 'volume', 'hl2', 'hlc3', 'ohlc4', 'hlcc4', 'time',
        'time_close', 'bar_index']);

    private history(e: Extract<IExpr, {k: 'idx'}>): any {
        const n = Math.round(num(this.eval(e.n)));
        if (Number.isNaN(n) || n < 0) {
            return NaN;
        }
        if (e.obj.k === 'id') {
            const c = this.find(e.obj.name);
            if (c) {
                const v = c.hist[this.bar - n];
                return v === undefined ? NaN : v;
            }
            if (PineRuntime.BAR_SERIES.has(e.obj.name)) {
                return this.barValue(e.obj.name, this.bar - n);
            }
        }
        // any other expression: keep its own history at this call site
        const key = `${this.ctx}#${e.id}`;
        let buf = this.state.get(key) as any[] | undefined;
        if (!buf) {
            buf = [];
            this.state.set(key, buf);
        }
        buf[this.bar] = this.eval(e.obj);
        const v = buf[this.bar - n];
        return v === undefined ? NaN : v;
    }

    private timeframeString(): string {
        const m = this.barMs / 60000;
        if (m < 1) {
            return `${Math.round(this.barMs / 1000)}S`;
        }
        if (m < 1440) {
            return String(Math.round(m));
        }
        if (m < 10080) {
            return Math.round(m / 1440) === 1 ? 'D' : `${Math.round(m / 1440)}D`;
        }
        if (m < 40000) {
            return 'W';
        }
        return 'M';
    }

    private name(name: string, line: number): any {
        const c = this.find(name);
        if (c) {
            const v = c.hist[this.bar];
            return v === undefined ? (c.persist ? c.last : NaN) : v;
        }
        if (PineRuntime.BAR_SERIES.has(name)) {
            return this.barValue(name, this.bar);
        }
        const dot = name.indexOf('.');
        if (dot > 0) {
            const base = this.find(name.slice(0, dot));
            if (base) {
                const obj = base.hist[this.bar] ?? base.last;
                const field = name.slice(dot + 1);
                return obj && typeof obj === 'object' && field in obj ? obj[field] : NaN;
            }
        }
        const t = this.times[this.bar];
        const p = () => nyParts(t);
        const tf = this.timeframeString();
        switch (name) {
            case 'last_bar_index':
                return this.bars.length - 1;
            case 'last_bar_time':
                return this.times[this.times.length - 1];
            case 'timenow':
                return Date.now();
            case 'tr':
            case 'ta.tr':
                return this.trueRange(false);
            case 'ta.vwap':
            case 'vwap':
                return this.vwap(this.barValue('hlc3', this.bar), this.stateAt('vwap'));
            case 'ta.obv':
            case 'obv':
                return this.cumState('obv', Math.sign(this.bars[this.bar].close - (this.bars[this.bar - 1]?.close ?? this.bars[this.bar].close))
                    * this.bars[this.bar].volume);
            case 'ta.accdist':
            case 'accdist': {
                const b = this.bars[this.bar];
                const mfm = b.high === b.low ? 0 : ((b.close - b.low) - (b.high - b.close)) / (b.high - b.low);
                return this.cumState('accdist', mfm * b.volume);
            }
            case 'year':
                return p().year;
            case 'month':
                return p().month;
            case 'dayofmonth':
                return p().day;
            case 'dayofweek':
                return p().dayofweek;
            case 'hour':
                return p().hour;
            case 'minute':
                return p().minute;
            case 'second':
                return p().second;
            case 'weekofyear': {
                const d = new Date(Date.UTC(p().year, p().month - 1, p().day));
                const jan1 = Date.UTC(p().year, 0, 1);
                return Math.ceil(((d.getTime() - jan1) / 86400000 + new Date(jan1).getUTCDay() + 1) / 7);
            }
            case 'timeframe.period':
            case 'period':
            case 'timeframe.main_period':
                return tf;
            case 'timeframe.multiplier':
            case 'interval':
                return Math.max(1, parseInt(tf, 10) || 1);
            case 'timeframe.isintraday':
                return this.barMs < 86400000;
            case 'timeframe.isminutes':
                return this.barMs >= 60000 && this.barMs < 86400000;
            case 'timeframe.isseconds':
                return this.barMs < 60000;
            case 'timeframe.isdaily':
                return tf.endsWith('D');
            case 'timeframe.isweekly':
                return tf === 'W';
            case 'timeframe.ismonthly':
                return tf === 'M';
            case 'timeframe.isdwm':
                return this.barMs >= 86400000;
            case 'syminfo.ticker':
            case 'syminfo.tickerid':
            case 'tickerid':
            case 'syminfo.root':
            case 'syminfo.description':
                return this.opts.ticker ?? 'SYMBOL';
            case 'syminfo.mintick':
                return this.opts.mintick ?? 0.01;
            case 'syminfo.pricescale':
                return Math.round(1 / (this.opts.mintick ?? 0.01));
            case 'syminfo.timezone':
                return NY;
            case 'syminfo.type':
                return 'forex';
            case 'syminfo.currency':
            case 'syminfo.basecurrency':
                return 'USD';
            case 'syminfo.session':
                return 'session.regular';
            case 'barstate.isfirst':
                return this.bar === 0;
            case 'barstate.islast':
                return this.bar === this.bars.length - 1;
            case 'barstate.ishistory':
                return this.bar < this.bars.length - 1;
            case 'barstate.isrealtime':
            case 'barstate.isnew':
                return this.bar === this.bars.length - 1 ? false : true;
            case 'barstate.isconfirmed':
                return this.bar < this.bars.length - 1 || this.bars[this.bar].complete;
            case 'barstate.islastconfirmedhistory':
                return this.bar === this.bars.length - 2;
            case 'math.pi':
                return Math.PI;
            case 'math.e':
                return Math.E;
            case 'math.phi':
                return 1.618033988749895;
            case 'math.rphi':
                return 0.618033988749895;
            case 'dayofweek.sunday':
                return 1;
            case 'dayofweek.monday':
                return 2;
            case 'dayofweek.tuesday':
                return 3;
            case 'dayofweek.wednesday':
                return 4;
            case 'dayofweek.thursday':
                return 5;
            case 'dayofweek.friday':
                return 6;
            case 'dayofweek.saturday':
                return 7;
            case 'label.all':
                return new PArray(this.labels.filter((l) => !l.deleted));
            case 'line.all':
                return new PArray(this.lines.filter((l) => !l.deleted));
            case 'box.all':
                return new PArray(this.boxes.filter((b) => !b.deleted));
            default:
                break;
        }
        if (name.startsWith('color.')) {
            const c = COLORS[name.slice(6)];
            if (c) {
                return hex(c);
            }
        }
        if (ENUM_PREFIXES.some((pre) => name.startsWith(pre))) {
            return name;
        }
        throw new PineError(`'${name}' is not supported yet`, line);
    }

    private cumState(key: string, v: number): number {
        return S.cum(this.stateAt(`${key}`), this.bar, v);
    }

    private stateAt(key: string): S.IState {
        const k = `${this.ctx}@${key}`;
        let st = this.state.get(k);
        if (!st) {
            st = {};
            this.state.set(k, st);
        }
        return st;
    }

    private trueRange(handleNa: boolean): number {
        const b = this.bars[this.bar];
        const prev = this.bars[this.bar - 1];
        if (!prev) {
            return handleNa ? b.high - b.low : NaN;
        }
        return Math.max(b.high - b.low, Math.abs(b.high - prev.close), Math.abs(b.low - prev.close));
    }

    // Session VWAP, restarting at each New York trading day.
    private vwap(src: number, s: S.IState): number {
        const p = nyParts(this.times[this.bar]);
        const day = `${p.year}-${p.month}-${p.day}`;
        if (s.b !== this.bar) {
            if (s.day !== day) {
                s.day = day;
                s.basePv = 0;
                s.baseV = 0;
            } else {
                s.basePv = s.pv;
                s.baseV = s.v;
            }
            s.b = this.bar;
        }
        const vol = this.bars[this.bar].volume;
        s.pv = s.basePv + src * vol;
        s.v = s.baseV + vol;
        return s.v ? s.pv / s.v : src;
    }

    // ---- calls ----

    private call(e: ICallNode): any {
        // a method on a value: x.f(...) where x is a variable or an expression
        let target: any;
        let method = '';
        if (e.target) {
            target = this.eval(e.target);
            method = e.callee.startsWith('.') ? e.callee.slice(1) : e.callee;
        } else {
            const dot = e.callee.indexOf('.');
            if (dot > 0) {
                const base = this.find(e.callee.slice(0, dot));
                if (base) {
                    target = base.hist[this.bar] ?? base.last;
                    method = e.callee.slice(dot + 1);
                }
            }
        }
        if (method) {
            const user = this.fns.get(method)?.find((f) => f.method);
            if (user) {
                return this.callUser(user, e, [target]);
            }
            const type = this.typeOf(target);
            const b = this.builtins[`${type}.${method}`];
            if (!b) {
                throw new PineError(`'${type}.${method}' is not supported yet`, e.line);
            }
            return b.f([target, ...this.bindArgs(b, e, 1)], e);
        }
        const name = e.callee;
        const user = this.fns.get(name);
        if (user) {
            const pick = user.find((f) => f.params.length === e.args.length + Object.keys(e.named).length) ?? user[0];
            return this.callUser(pick, e, []);
        }
        if (name === 'input' || name.startsWith('input.')) {
            return this.input(e);
        }
        if (name === 'request.security' || (name === 'security' && this.opts.version < 5)) {
            return this.security(e);
        }
        const b = this.builtins[name] ?? this.builtins[ALIASES[name] ?? ''];
        if (!b) {
            throw new PineError(`'${name}()' is not supported yet`, e.line);
        }
        return b.f(this.bindArgs(b, e, 0), e);
    }

    private typeOf(v: any): string {
        if (v instanceof PArray) {
            return 'array';
        }
        if (v instanceof PLabel) {
            return 'label';
        }
        if (v instanceof PLine) {
            return 'line';
        }
        if (v instanceof PBox) {
            return 'box';
        }
        if (v instanceof Inert) {
            return 'inert';
        }
        if (typeof v === 'string') {
            return 'str';
        }
        if (isColor(v)) {
            return 'color';
        }
        return 'math';
    }

    private bindArgs(b: IBuiltin, e: ICallNode, skip: number): any[] {
        const out: any[] = [];
        if (b.rest) {
            return e.args.map((a) => this.eval(a));
        }
        e.args.forEach((a, i) => {
            out[i + skip] = this.eval(a);
        });
        for (const [key, ex] of Object.entries(e.named)) {
            const i = b.p.indexOf(key);
            if (i >= 0) {
                out[i] = this.eval(ex);
            }
        }
        return out.slice(skip);
    }

    private callUser(fn: IFnStmt, e: ICallNode, pre: any[]): any {
        if (++this.depth > 200) {
            throw new PineError('Too deep recursion', e.line);
        }
        const values: any[] = [...pre];
        e.args.forEach((a) => values.push(this.eval(a)));
        for (const [key, ex] of Object.entries(e.named)) {
            const i = fn.params.findIndex((p) => p.name === key);
            if (i >= 0) {
                values[i] = this.eval(ex);
            }
        }
        const saveFrames = this.frames;
        const saveCtx = this.ctx;
        const ctx = `${saveCtx}/${e.id}`;
        const frame = new Map<string, ICell>();
        fn.params.forEach((p, i) => {
            const v = values[i] !== undefined ? values[i] : p.def ? this.eval(p.def) : NaN;
            const c = this.cell(`${ctx}:p${i}`);
            this.write(c, v);
            frame.set(p.name, c);
        });
        this.ctx = ctx;
        this.frames = [saveFrames[0], frame];
        try {
            return this.execList(fn.body);
        } finally {
            this.frames = saveFrames;
            this.ctx = saveCtx;
            this.depth--;
        }
    }

    private security(e: ICallNode): any {
        const tfNode = e.named.timeframe ?? e.named.resolution ?? e.args[1];
        const exprNode = e.named.expression ?? e.args[2];
        const tf = tfNode ? this.eval(tfNode) : '';
        if (tf === '' || tf === this.timeframeString() || isNa(tf)) {
            return exprNode ? this.eval(exprNode) : NaN;
        }
        throw new PineError('Other timeframes (request.security) are not supported yet', e.line);
    }

    // input(), input.int() ...: the setting's value; the first call also describes the setting.
    private input(e: ICallNode): any {
        const kind = e.callee === 'input' ? '' : e.callee.slice(6);
        const order: Record<string, string[]> = {
            '': this.opts.version >= 5 ? ['defval', 'title', 'tooltip', 'inline', 'group'] : ['defval', 'title', 'type', 'minval', 'maxval',
                'confirm', 'step', 'options'],
            int: ['defval', 'title', 'minval', 'maxval', 'step'],
            float: ['defval', 'title', 'minval', 'maxval', 'step'],
            string: ['defval', 'title', 'options'],
            timeframe: ['defval', 'title', 'options'],
            session: ['defval', 'title', 'options'],
        };
        const names = order[kind] ?? ['defval', 'title'];
        const arg = (key: string): IExpr | undefined => e.named[key] ?? e.args[names.indexOf(key)];
        const key = `i${e.id}`;
        const defNode = arg('defval');
        let meta = this.inputs.get(key);
        if (!meta) {
            let type: IPineInput['type'] = 'other';
            let def: any;
            const typeArg = arg('type') ? String(this.eval(arg('type') as IExpr)) : '';
            if (kind === 'source' || (defNode?.k === 'id' && SOURCES.includes(defNode.name)) || typeArg === 'input.source') {
                type = 'source';
                def = defNode?.k === 'id' && SOURCES.includes(defNode.name) ? defNode.name : 'close';
            } else {
                def = defNode ? this.eval(defNode) : NaN;
                if (kind === 'int' || typeArg === 'input.integer' || typeArg === 'input.int') {
                    type = 'int';
                } else if (kind === 'float' || typeArg === 'input.float') {
                    type = 'float';
                } else if (kind === 'bool' || typeArg === 'input.bool' || typeof def === 'boolean') {
                    type = 'bool';
                } else if (kind === 'color' || typeArg === 'input.color' || isColor(def)) {
                    type = 'color';
                } else if (kind === 'string' || kind === 'timeframe' || kind === 'session' || kind === 'text_area'
                    || typeArg === 'input.string' || typeArg === 'input.resolution' || typeof def === 'string') {
                    type = 'string';
                } else if (typeof def === 'number') {
                    type = Number.isInteger(def) && kind !== 'price' ? 'int' : 'float';
                }
            }
            const title = arg('title') ? String(this.eval(arg('title') as IExpr)) : `Input ${this.inputs.size + 1}`;
            const optNode = e.named.options ?? (names.includes('options') ? e.args[names.indexOf('options')] : undefined);
            const options = optNode ? this.eval(optNode) : undefined;
            const min = arg('minval') ? num(this.eval(arg('minval') as IExpr)) : undefined;
            const step = arg('step') ? num(this.eval(arg('step') as IExpr)) : undefined;
            meta = {key, title, type, def: isColor(def) ? css(def) ?? '' : def,
                options: options instanceof Tuple ? options.items.map(String) : undefined,
                min: Number.isNaN(min) ? undefined : min, step: Number.isNaN(step) ? undefined : step};
            this.inputs.set(key, meta);
        }
        const given = this.opts.inputs?.[key];
        if (meta.type === 'source') {
            const src = typeof given === 'string' && SOURCES.includes(given) ? given : String(meta.def);
            return this.barValue(src, this.bar);
        }
        if (meta.type === 'color') {
            return defNode ? this.eval(defNode) : NaN;
        }
        if (given === undefined) {
            return meta.def;
        }
        if (meta.type === 'bool') {
            return given === 'Yes' || given === 1 || given === 'true';
        }
        if (meta.type === 'int' || meta.type === 'float') {
            return Number(given);
        }
        return given;
    }

    // ---- built-in functions ----

    private st(node: ICallNode): S.IState {
        return this.stateAt(String(node.id));
    }

    private makeBuiltins(): Record<string, IBuiltin> {
        const B: Record<string, IBuiltin> = {};
        const def = (name: string, p: string[], f: IBuiltin['f'], rest = false) => {
            B[name] = {p, f, rest};
        };
        const bar = () => this.bar;
        const N = (v: any, d = NaN) => (v === undefined ? d : num(v));

        // -- declaration --
        const declare = (a: any[]) => {
            this.title = String(a[0] ?? 'Script');
            if (a[1] !== undefined && !isNa(a[1])) {
                this.short = String(a[1]);
            }
            this.overlay = a[2] === true;
            if (a[4] !== undefined && !isNa(a[4])) {
                this.precision = num(a[4]);
            }
            return NaN;
        };
        const declParams = ['title', 'shorttitle', 'overlay', 'format', 'precision', 'scale', 'max_bars_back', 'timeframe',
            'timeframe_gaps', 'explicit_plot_zorder', 'max_lines_count', 'max_labels_count', 'max_boxes_count'];
        def('indicator', declParams, (a) => {
            if (this.bar === 0) {
                this.maxLines = N(a[10], 50);
                this.maxLabels = N(a[11], 50);
                this.maxBoxes = N(a[12], 50);
            }
            return declare(a);
        });
        def('strategy', declParams, () => {
            throw new PineError('Strategies are not supported, only indicators');
        });

        // -- na / casts --
        def('na', ['x'], (a) => isNa(a[0]));
        def('nz', ['source', 'replacement'], (a) => (isNa(a[0]) ? (a[1] === undefined ? 0 : a[1]) : a[0]));
        def('fixnan', ['source'], (a, n) => {
            const s = this.st(n);
            if (!isNa(a[0])) {
                s.v = a[0];
            }
            return s.v ?? NaN;
        });
        def('iff', ['condition', 'then', '_else'], (a) => (this.truthy(a[0]) ? a[1] : a[2]));
        def('int', ['x'], (a) => (isNa(a[0]) ? NaN : Math.trunc(num(a[0]))));
        def('float', ['x'], (a) => num(a[0]));
        def('bool', ['x'], (a) => this.truthy(a[0]));
        def('string', ['x'], (a) => (isNa(a[0]) ? '' : String(a[0])));
        def('color', ['x'], (a) => a[0]);

        // -- math --
        const m1 = (name: string, fn: (x: number) => number) => def(`math.${name}`, ['number'], (a) => fn(num(a[0])));
        m1('abs', Math.abs);
        m1('sqrt', Math.sqrt);
        m1('log', Math.log);
        m1('log10', Math.log10);
        m1('exp', Math.exp);
        m1('sign', Math.sign);
        m1('floor', Math.floor);
        m1('ceil', Math.ceil);
        m1('sin', Math.sin);
        m1('cos', Math.cos);
        m1('tan', Math.tan);
        m1('asin', Math.asin);
        m1('acos', Math.acos);
        m1('atan', Math.atan);
        m1('toradians', (x) => (x * Math.PI) / 180);
        m1('todegrees', (x) => (x * 180) / Math.PI);
        def('math.round', ['number', 'precision'], (a) => {
            const x = num(a[0]);
            if (a[1] === undefined || isNa(a[1])) {
                return Math.round(x);
            }
            const f = 10 ** num(a[1]);
            return Math.round(x * f) / f;
        });
        def('math.pow', ['base', 'exponent'], (a) => num(a[0]) ** num(a[1]));
        def('math.max', [], (a) => {
            const xs = a.map(num);
            return xs.some(Number.isNaN) ? NaN : Math.max(...xs);
        }, true);
        def('math.min', [], (a) => {
            const xs = a.map(num);
            return xs.some(Number.isNaN) ? NaN : Math.min(...xs);
        }, true);
        def('math.avg', [], (a) => a.map(num).reduce((x, y) => x + y, 0) / a.length, true);
        def('math.random', ['min', 'max', 'seed'], (a) => N(a[0], 0) + Math.random() * (N(a[1], 1) - N(a[0], 0)));
        def('math.sum', ['source', 'length'], (a, n) => S.sum(this.st(n), bar(), num(a[0]), N(a[1])));
        def('math.round_to_mintick', ['number'], (a) => {
            const t = this.opts.mintick ?? 0.01;
            return Math.round(num(a[0]) / t) * t;
        });

        // -- ta --
        const src = (v: any) => num(v);
        def('ta.sma', ['source', 'length'], (a, n) => S.sma(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.ema', ['source', 'length'], (a, n) => S.ema(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.rma', ['source', 'length'], (a, n) => S.rma(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.wma', ['source', 'length'], (a, n) => S.wma(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.hma', ['source', 'length'], (a, n) => S.hma(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.vwma', ['source', 'length'], (a, n) => S.vwma(this.st(n), bar(), src(a[0]), this.bars[this.bar].volume, N(a[1])));
        def('ta.swma', ['source'], (a, n) => S.swma(this.st(n), bar(), src(a[0])));
        def('ta.alma', ['series', 'length', 'offset', 'sigma'], (a, n) => S.alma(this.st(n), bar(), src(a[0]), N(a[1]), N(a[2], 0.85), N(a[3], 6)));
        def('ta.linreg', ['source', 'length', 'offset'], (a, n) => S.linreg(this.st(n), bar(), src(a[0]), N(a[1]), N(a[2], 0)));
        def('ta.stdev', ['source', 'length', 'biased'], (a, n) => S.stdev(this.st(n), bar(), src(a[0]), N(a[1]), a[2] !== false));
        def('ta.variance', ['source', 'length', 'biased'], (a, n) => S.variance(this.st(n), bar(), src(a[0]), N(a[1]), a[2] !== false));
        def('ta.dev', ['source', 'length'], (a, n) => S.dev(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.median', ['source', 'length'], (a, n) => S.median(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.percentrank', ['source', 'length'], (a, n) => S.percentrank(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.correlation', ['source1', 'source2', 'length'], (a, n) => S.correlation(this.st(n), bar(), src(a[0]), src(a[1]), N(a[2])));
        const hiLo = (high: boolean, bars: boolean) => (a: any[], n: ICallNode) => {
            const one = a.length < 2 || a[1] === undefined;
            const v = one ? this.barValue(high ? 'high' : 'low', this.bar) : src(a[0]);
            const len = N(one ? a[0] : a[1]);
            if (bars) {
                return S.extremeBars(this.st(n), bar(), v, len, high);
            }
            return high ? S.highest(this.st(n), bar(), v, len) : S.lowest(this.st(n), bar(), v, len);
        };
        def('ta.highest', ['source', 'length'], hiLo(true, false));
        def('ta.lowest', ['source', 'length'], hiLo(false, false));
        def('ta.highestbars', ['source', 'length'], hiLo(true, true));
        def('ta.lowestbars', ['source', 'length'], hiLo(false, true));
        def('ta.change', ['source', 'length'], (a, n) => {
            if (typeof a[0] === 'boolean') {
                const prev = S.ago(this.st(n), bar(), a[0] ? 1 : 0, N(a[1], 1));
                return Number.isNaN(prev) ? false : (a[0] ? 1 : 0) !== prev;
            }
            return S.change(this.st(n), bar(), src(a[0]), N(a[1], 1));
        });
        def('ta.mom', ['source', 'length'], (a, n) => S.change(this.st(n), bar(), src(a[0]), N(a[1], 10)));
        def('ta.roc', ['source', 'length'], (a, n) => {
            const v = src(a[0]);
            const p = S.ago(this.st(n), bar(), v, N(a[1]));
            return p ? (100 * (v - p)) / p : NaN;
        });
        def('ta.rsi', ['source', 'length'], (a, n) => S.rsi(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.cci', ['source', 'length'], (a, n) => {
            const st = this.st(n);
            const v = src(a[0]);
            const ma = S.sma((st.m ??= {}), bar(), v, N(a[1]));
            const d = S.dev((st.d ??= {}), bar(), v, N(a[1]));
            return d ? (v - ma) / (0.015 * d) : NaN;
        });
        def('ta.cmo', ['series', 'length'], (a, n) => {
            const st = this.st(n);
            const ch = S.change((st.c ??= {}), bar(), src(a[0]), 1);
            const up = S.sum((st.u ??= {}), bar(), Number.isNaN(ch) ? NaN : Math.max(ch, 0), N(a[1]));
            const dn = S.sum((st.d ??= {}), bar(), Number.isNaN(ch) ? NaN : Math.max(-ch, 0), N(a[1]));
            return up + dn ? (100 * (up - dn)) / (up + dn) : NaN;
        });
        def('ta.stoch', ['source', 'high', 'low', 'length'], (a, n) => {
            const st = this.st(n);
            const hh = S.highest((st.h ??= {}), bar(), src(a[1]), N(a[3]));
            const ll = S.lowest((st.l ??= {}), bar(), src(a[2]), N(a[3]));
            return hh === ll ? NaN : (100 * (src(a[0]) - ll)) / (hh - ll);
        });
        def('ta.tr', ['handle_na'], (a) => this.trueRange(a[0] === true));
        def('ta.atr', ['length'], (a, n) => S.rma(this.st(n), bar(), this.trueRange(true), N(a[0])));
        def('ta.wpr', ['length'], (a, n) => {
            const st = this.st(n);
            const hh = S.highest((st.h ??= {}), bar(), this.bars[this.bar].high, N(a[0]));
            const ll = S.lowest((st.l ??= {}), bar(), this.bars[this.bar].low, N(a[0]));
            return hh === ll ? NaN : (100 * (this.bars[this.bar].close - hh)) / (hh - ll);
        });
        def('ta.mfi', ['series', 'length'], (a, n) => {
            const st = this.st(n);
            const v = src(a[0]);
            const ch = S.change((st.c ??= {}), bar(), v, 1);
            const vol = this.bars[this.bar].volume;
            const up = S.sum((st.u ??= {}), bar(), ch > 0 ? v * vol : 0, N(a[1]));
            const dn = S.sum((st.d ??= {}), bar(), ch < 0 ? v * vol : 0, N(a[1]));
            return dn === 0 ? 100 : 100 - 100 / (1 + up / dn);
        });
        def('ta.tsi', ['source', 'short_length', 'long_length'], (a, n) => {
            const st = this.st(n);
            const ch = S.change((st.c ??= {}), bar(), src(a[0]), 1);
            const s1 = S.ema((st.a ??= {}), bar(), S.ema((st.b ??= {}), bar(), ch, N(a[2])), N(a[1]));
            const s2 = S.ema((st.e ??= {}), bar(), S.ema((st.f ??= {}), bar(), Math.abs(ch), N(a[2])), N(a[1]));
            return s2 ? s1 / s2 : NaN;
        });
        def('ta.crossover', ['source1', 'source2'], (a, n) => S.crossover(this.st(n), bar(), src(a[0]), src(a[1])));
        def('ta.crossunder', ['source1', 'source2'], (a, n) => S.crossunder(this.st(n), bar(), src(a[0]), src(a[1])));
        def('ta.cross', ['source1', 'source2'], (a, n) => {
            const st = this.st(n);
            return S.crossover((st.o ??= {}), bar(), src(a[0]), src(a[1])) || S.crossunder((st.u ??= {}), bar(), src(a[0]), src(a[1]));
        });
        def('ta.rising', ['source', 'length'], (a, n) => S.rising(this.st(n), bar(), src(a[0]), N(a[1])));
        def('ta.falling', ['source', 'length'], (a, n) => S.falling(this.st(n), bar(), src(a[0]), N(a[1])));
        const pivotFn = (high: boolean) => (a: any[], n: ICallNode) => {
            const two = a[2] === undefined;
            const v = two ? this.barValue(high ? 'high' : 'low', this.bar) : src(a[0]);
            return S.pivot(this.st(n), bar(), v, N(two ? a[0] : a[1]), N(two ? a[1] : a[2]), high);
        };
        def('ta.pivothigh', ['source', 'leftbars', 'rightbars'], pivotFn(true));
        def('ta.pivotlow', ['source', 'leftbars', 'rightbars'], pivotFn(false));
        def('ta.valuewhen', ['condition', 'source', 'occurrence'], (a, n) => S.valuewhen(this.st(n), bar(), this.truthy(a[0]), a[1], N(a[2], 0)));
        def('ta.barssince', ['condition'], (a, n) => S.barssince(this.st(n), bar(), this.truthy(a[0])));
        def('ta.cum', ['source'], (a, n) => S.cum(this.st(n), bar(), src(a[0])));
        def('ta.range', ['source', 'length'], (a, n) => {
            const st = this.st(n);
            return S.highest((st.h ??= {}), bar(), src(a[0]), N(a[1])) - S.lowest((st.l ??= {}), bar(), src(a[0]), N(a[1]));
        });
        def('ta.vwap', ['source', 'anchor', 'stdev_mult'], (a, n) => this.vwap(src(a[0]), this.st(n)));
        def('ta.sar', ['start', 'inc', 'max'], (a, n) => {
            const b = this.bars[this.bar];
            const p = this.bars[this.bar - 1];
            return S.sar(this.st(n), bar(), b.high, b.low, N(a[0], 0.02), N(a[1], 0.02), N(a[2], 0.2), p?.high ?? NaN, p?.low ?? NaN);
        });
        def('ta.macd', ['source', 'fastlen', 'slowlen', 'siglen'], (a, n) => {
            const st = this.st(n);
            const v = src(a[0]);
            const m = S.ema((st.f ??= {}), bar(), v, N(a[1])) - S.ema((st.s ??= {}), bar(), v, N(a[2]));
            const sig = S.ema((st.g ??= {}), bar(), m, N(a[3]));
            return new Tuple([m, sig, m - sig]);
        });
        def('ta.bb', ['series', 'length', 'mult'], (a, n) => {
            const st = this.st(n);
            const v = src(a[0]);
            const basis = S.sma((st.m ??= {}), bar(), v, N(a[1]));
            const d = S.stdev((st.d ??= {}), bar(), v, N(a[1])) * N(a[2]);
            return new Tuple([basis, basis + d, basis - d]);
        });
        def('ta.bbw', ['series', 'length', 'mult'], (a, n) => {
            const st = this.st(n);
            const v = src(a[0]);
            const basis = S.sma((st.m ??= {}), bar(), v, N(a[1]));
            const d = S.stdev((st.d ??= {}), bar(), v, N(a[1])) * N(a[2]);
            return basis ? (2 * d) / basis : NaN;
        });
        const kc = (a: any[], n: ICallNode) => {
            const st = this.st(n);
            const v = src(a[0]);
            const basis = S.ema((st.m ??= {}), bar(), v, N(a[1]));
            const b = this.bars[this.bar];
            const range = a[3] === false ? b.high - b.low : this.trueRange(true);
            const r = S.ema((st.r ??= {}), bar(), range, N(a[1])) * N(a[2]);
            return [basis, basis + r, basis - r];
        };
        def('ta.kc', ['series', 'length', 'mult', 'useTrueRange'], (a, n) => new Tuple(kc(a, n)));
        def('ta.kcw', ['series', 'length', 'mult', 'useTrueRange'], (a, n) => {
            const [m, u, l] = kc(a, n);
            return m ? (u - l) / m : NaN;
        });
        def('ta.dmi', ['diLength', 'adxSmoothing'], (a, n) => {
            const st = this.st(n);
            const b = this.bars[this.bar];
            const p = this.bars[this.bar - 1];
            const up = p ? b.high - p.high : NaN;
            const down = p ? p.low - b.low : NaN;
            const plusDM = Number.isNaN(up) ? NaN : up > down && up > 0 ? up : 0;
            const minusDM = Number.isNaN(down) ? NaN : down > up && down > 0 ? down : 0;
            const trR = S.rma((st.t ??= {}), bar(), this.trueRange(true), N(a[0]));
            const plus = (100 * S.rma((st.p ??= {}), bar(), plusDM, N(a[0]))) / trR;
            const minus = (100 * S.rma((st.m ??= {}), bar(), minusDM, N(a[0]))) / trR;
            const sum = plus + minus;
            const adx = 100 * S.rma((st.a ??= {}), bar(), Math.abs(plus - minus) / (sum === 0 ? 1 : sum), N(a[1]));
            return new Tuple([plus, minus, adx]);
        });
        def('ta.supertrend', ['factor', 'atrPeriod'], (a, n) => {
            const st = this.st(n);
            const b = this.bars[this.bar];
            const atr = S.rma((st.atr ??= {}), bar(), this.trueRange(true), N(a[1]));
            const mid = (b.high + b.low) / 2;
            let upper = mid + N(a[0]) * atr;
            let lower = mid - N(a[0]) * atr;
            if (st.b !== this.bar) {
                st.pl = st.l;
                st.pu = st.u;
                st.pd = st.d;
                st.ps = st.s;
                st.b = this.bar;
            }
            const prevClose = this.bars[this.bar - 1]?.close ?? NaN;
            if (!isNa(st.pl)) {
                lower = lower > st.pl || prevClose < st.pl ? lower : st.pl;
                upper = upper < st.pu || prevClose > st.pu ? upper : st.pu;
            }
            let dir: number;
            if (isNa(atr) || isNa(st.ps)) {
                dir = 1;
            } else if (st.ps === st.pu) {
                dir = b.close > upper ? -1 : 1;
            } else {
                dir = b.close < lower ? 1 : -1;
            }
            const out = dir === -1 ? lower : upper;
            st.l = lower;
            st.u = upper;
            st.d = dir;
            st.s = out;
            return new Tuple([out, dir]);
        });

        // -- strings --
        const fmt = (v: any, f?: any): string => {
            if (isNa(v)) {
                return 'NaN';
            }
            if (typeof v === 'number') {
                if (f === 'format.mintick') {
                    const t = this.opts.mintick ?? 0.01;
                    return v.toFixed(Math.max(0, Math.round(-Math.log10(t))));
                }
                if (f === 'format.percent') {
                    return `${(v).toFixed(2)}%`;
                }
                if (f === 'format.volume') {
                    const abs = Math.abs(v);
                    return abs >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : abs >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : abs >= 1e3 ? `${(v / 1e3).toFixed(2)}K` : String(v);
                }
                if (typeof f === 'string' && /^[#0.,]+$/.test(f)) {
                    const dec = (f.split('.')[1] ?? '').length;
                    return v.toFixed(dec);
                }
                return Number.isInteger(v) ? String(v) : String(Math.round(v * 1e8) / 1e8);
            }
            return String(v);
        };
        def('str.tostring', ['value', 'format'], (a) => fmt(a[0], a[1]));
        def('str.tonumber', ['string'], (a) => {
            const v = Number(a[0]);
            return Number.isFinite(v) ? v : NaN;
        });
        def('str.length', ['string'], (a) => String(a[0] ?? '').length);
        def('str.contains', ['source', 'str'], (a) => String(a[0]).includes(String(a[1])));
        def('str.startswith', ['source', 'str'], (a) => String(a[0]).startsWith(String(a[1])));
        def('str.endswith', ['source', 'str'], (a) => String(a[0]).endsWith(String(a[1])));
        def('str.pos', ['source', 'str'], (a) => {
            const i = String(a[0]).indexOf(String(a[1]));
            return i < 0 ? NaN : i;
        });
        def('str.substring', ['source', 'begin_pos', 'end_pos'], (a) => String(a[0]).substring(num(a[1]), a[2] === undefined ? undefined : num(a[2])));
        def('str.replace_all', ['source', 'target', 'replacement'], (a) => String(a[0]).split(String(a[1])).join(String(a[2])));
        def('str.replace', ['source', 'target', 'replacement', 'occurrence'], (a) => String(a[0]).replace(String(a[1]), String(a[2])));
        def('str.upper', ['source'], (a) => String(a[0]).toUpperCase());
        def('str.lower', ['source'], (a) => String(a[0]).toLowerCase());
        def('str.split', ['string', 'separator'], (a) => new PArray(String(a[0]).split(String(a[1]))));
        def('str.format', [], (a) => String(a[0]).replace(/\{(\d+)(,[^}]*)?\}/g, (_, i) => fmt(a[Number(i) + 1])), true);
        def('str.trim', ['source'], (a) => String(a[0]).trim());
        def('str.repeat', ['source', 'repeat', 'separator'], (a) => Array(Math.max(0, num(a[1]))).fill(String(a[0])).join(a[2] ?? ''));

        // -- colors --
        const toColor = (v: any): IColor | null => (isColor(v) ? v : null);
        def('color.new', ['color', 'transp'], (a) => withTransp(toColor(a[0]), a[1]));
        def('color.rgb', ['red', 'green', 'blue', 'transp'], (a) => ({r: num(a[0]), g: num(a[1]), b: num(a[2]),
            a: a[3] === undefined ? 1 : 1 - num(a[3]) / 100}));
        def('color.r', ['color'], (a) => toColor(a[0])?.r ?? NaN);
        def('color.g', ['color'], (a) => toColor(a[0])?.g ?? NaN);
        def('color.b', ['color'], (a) => toColor(a[0])?.b ?? NaN);
        def('color.t', ['color'], (a) => (toColor(a[0]) ? (1 - (toColor(a[0]) as IColor).a) * 100 : NaN));
        def('color.from_gradient', ['value', 'bottom_value', 'top_value', 'bottom_color', 'top_color'], (a) => {
            const lo = toColor(a[3]);
            const hi = toColor(a[4]);
            if (!lo || !hi || isNa(a[0])) {
                return NaN;
            }
            const t = Math.max(0, Math.min(1, (num(a[0]) - num(a[1])) / ((num(a[2]) - num(a[1])) || 1)));
            return {r: lo.r + (hi.r - lo.r) * t, g: lo.g + (hi.g - lo.g) * t, b: lo.b + (hi.b - lo.b) * t, a: lo.a + (hi.a - lo.a) * t};
        });

        // -- time --
        def('time', ['timeframe', 'session', 'timezone'], (a) => {
            const t = this.times[this.bar];
            const session = a[1];
            if (typeof session !== 'string' || !session) {
                return t;
            }
            const m = session.match(/^(\d{2})(\d{2})-(\d{2})(\d{2})(?::(\d+))?/);
            if (!m) {
                return t;
            }
            const p = nyParts(t);
            const now = p.hour * 60 + p.minute;
            const from = Number(m[1]) * 60 + Number(m[2]);
            const to = Number(m[3]) * 60 + Number(m[4]);
            const inside = from <= to ? now >= from && now < to : now >= from || now < to;
            const days = m[5];
            return inside && (!days || days.includes(String(p.dayofweek))) ? t : NaN;
        });
        def('time_close', ['timeframe', 'session'], () => this.times[this.bar] + this.barMs);
        def('timestamp', [], (a) => {
            const xs = typeof a[0] === 'string' && a.length > 1 ? a.slice(1) : a;
            if (typeof xs[0] === 'string') {
                const parsed = Date.parse(xs[0]);
                return Number.isNaN(parsed) ? NaN : parsed;
            }
            return nyToUtc(num(xs[0]), num(xs[1]), num(xs[2]), N(xs[3], 0), N(xs[4], 0), N(xs[5], 0));
        }, true);
        const part = (key: string) => (a: any[]) => (isNa(a[0]) ? NaN : nyParts(num(a[0]))[key]);
        def('year', ['time'], part('year'));
        def('month', ['time'], part('month'));
        def('dayofmonth', ['time'], part('day'));
        def('dayofweek', ['time'], part('dayofweek'));
        def('hour', ['time'], part('hour'));
        def('minute', ['time'], part('minute'));
        def('second', ['time'], part('second'));
        def('timeframe.in_seconds', ['timeframe'], () => this.barMs / 1000);
        def('timeframe.change', ['timeframe'], (a) => {
            const tf = String(a[0] ?? 'D');
            const cur = nyParts(this.times[this.bar]);
            const prev = this.bar ? nyParts(this.times[this.bar - 1]) : null;
            if (!prev) {
                return true;
            }
            if (tf === 'W' || tf === '1W') {
                return cur.dayofweek < prev.dayofweek;
            }
            if (tf === 'M' || tf === '1M') {
                return cur.month !== prev.month;
            }
            if (tf.endsWith('D')) {
                return cur.day !== prev.day;
            }
            const min = parseInt(tf, 10) || 60;
            return Math.floor(this.times[this.bar] / (min * 60000)) !== Math.floor(this.times[this.bar - 1] / (min * 60000));
        });

        // -- output: plots --
        const kindOf = (style: any): IPlotKind => {
            const s = String(style ?? '');
            if (s.includes('histogram') || s.includes('columns')) {
                return 'histogram';
            }
            if (s.includes('circles') || s.includes('cross')) {
                return 'dots';
            }
            if (s.includes('step')) {
                return 'step';
            }
            return 'line';
        };
        def('plot', ['series', 'title', 'color', 'linewidth', 'style', 'trackprice', 'histbase', 'offset', 'join', 'editable',
            'show_last', 'display', 'transp'], (a, n) => {
            const key = `p${n.id}`;
            let p = this.plots.get(key);
            const color = withTransp(toColor(a[2]), a[12]);
            if (!p) {
                const width = N(a[3], 1);
                p = {key, title: a[1] ? String(a[1]) : `Plot ${this.plots.size + 1}`, kind: kindOf(a[4]), width: Math.max(1, width),
                    color: css(color) ?? '#2196F3', values: [], colors: [], hidden: width === 0 || a[11] === 'display.none',
                    offset: N(a[7], 0) || 0};
                this.plots.set(key, p);
            }
            const v = num(a[0]);
            const c = a[2] === undefined ? p.color : css(color);
            p.values[this.bar] = Number.isNaN(v) || c === null ? null : v;
            p.colors[this.bar] = p.hidden ? 'rgba(0, 0, 0, 0)' : c;
            return {plot: key};
        });
        const markShape = (a: any[], glyph: string, styleName: string, location: string, color: IColor | null,
                           text: string, textColor: IColor | null, size: string) => {
            const b = this.bars[this.bar];
            const v = a[0];
            if (isNa(v) || v === false || (typeof v === 'number' && v === 0 && location !== 'location.absolute')) {
                return;
            }
            const price = location === 'location.absolute' ? num(v) : location === 'location.belowbar' || location === 'location.bottom'
                ? b.low : b.high;
            const below = location === 'location.belowbar' || location === 'location.bottom'
                || (location === 'location.absolute' && (styleName.includes('labelup') || styleName.includes('triangleup') || styleName.includes('arrowup')));
            const bubble = styleName.includes('label');
            const colorCss = css(color) ?? '#2196F3';
            this.shapeMarks.push({kind: 'label', i: this.bar, price, text: bubble ? (text || ' ') : [glyph, text].filter(Boolean).join('\n'),
                color: colorCss, below, bubble, textColor: css(textColor) ?? (bubble ? '#FFFFFF' : colorCss), size});
        };
        const GLYPH: Record<string, string> = {
            'shape.xcross': '×', 'shape.cross': '+', 'shape.circle': '●', 'shape.triangleup': '▲', 'shape.triangledown': '▼',
            'shape.flag': '⚑', 'shape.arrowup': '⬆', 'shape.arrowdown': '⬇', 'shape.square': '■', 'shape.diamond': '◆',
            'shape.labelup': '', 'shape.labeldown': '',
        };
        def('plotshape', ['series', 'title', 'style', 'location', 'color', 'offset', 'text', 'textcolor', 'editable', 'size',
            'show_last', 'display', 'transp'], (a) => {
            if (a[11] === 'display.none') {
                return NaN;
            }
            const style = String(a[2] ?? 'shape.xcross');
            markShape(a, GLYPH[style] ?? '●', style, String(a[3] ?? 'location.abovebar'),
                withTransp(toColor(a[4]), a[12]) ?? hex(COLORS.blue), a[6] ? String(a[6]) : '', toColor(a[7]), String(a[9] ?? 'size.auto'));
            return NaN;
        });
        def('plotchar', ['series', 'title', 'char', 'location', 'color', 'offset', 'text', 'textcolor', 'editable', 'size',
            'show_last', 'display', 'transp'], (a) => {
            if (a[11] === 'display.none') {
                return NaN;
            }
            markShape(a, a[2] ? String(a[2]) : '★', 'char', String(a[3] ?? 'location.abovebar'),
                withTransp(toColor(a[4]), a[12]) ?? hex(COLORS.blue), a[6] ? String(a[6]) : '', toColor(a[7]), String(a[9] ?? 'size.auto'));
            return NaN;
        });
        def('plotarrow', ['series', 'title', 'colorup', 'colordown'], (a) => {
            const v = num(a[0]);
            if (!Number.isNaN(v) && v !== 0) {
                markShape([v], v > 0 ? '⬆' : '⬇', 'arrow', v > 0 ? 'location.belowbar' : 'location.abovebar',
                    toColor(v > 0 ? a[2] : a[3]) ?? hex(v > 0 ? COLORS.green : COLORS.red), '', null, 'size.auto');
            }
            return NaN;
        });
        def('hline', ['price', 'title', 'color', 'linestyle', 'linewidth', 'editable', 'display'], (a, n) => {
            const key = `h${n.id}`;
            if (!this.hlines.has(key) && a[6] !== 'display.none') {
                this.hlines.set(key, {key, title: a[1] ? String(a[1]) : 'Level', value: num(a[0]), color: css(toColor(a[2])) ?? '#787B86'});
            }
            return {hline: key, value: num(a[0])};
        });
        def('fill', ['hline1', 'hline2', 'color', 'title', 'editable', 'show_last', 'fillgaps', 'display', 'transp'], (a, n) => {
            const key = `f${n.id}`;
            const side = (h: any): string | number | null => (h?.plot ? h.plot : h?.hline !== undefined ? h.value : null);
            const from = side(a[0]);
            const to = side(a[1]);
            if (from === null || to === null) {
                return NaN;
            }
            let f = this.fills.get(key);
            if (!f) {
                f = {key, title: a[3] ? String(a[3]) : 'Background', from, to, colors: []};
                this.fills.set(key, f);
            }
            // gradient form: fill(p1, p2, top_value, bottom_value, top_color, bottom_color)
            const colorArg = isColor(a[2]) || isNa(a[2]) ? a[2] : n.named.top_color ? this.eval(n.named.top_color) : undefined;
            let c = withTransp(toColor(colorArg), a[8]);
            if (c && c.a === 1 && this.opts.version < 5) {
                c = {...c, a: 0.2};   // v4's default fill transparency
            }
            f.colors[this.bar] = css(c);
            return NaN;
        });
        for (const n of ['bgcolor', 'barcolor', 'alertcondition', 'alert', 'log.info', 'log.warning', 'log.error', 'runtime.error',
            'max_bars_back']) {
            def(n, [], () => NaN, true);
        }

        // -- drawings --
        const trim = <T extends {deleted: boolean}>(list: T[], max: number) => {
            const alive = list.filter((x) => !x.deleted);
            for (let i = 0; i < alive.length - max; i++) {
                alive[i].deleted = true;
            }
            if (list.length > max * 4) {
                const keep = list.filter((x) => !x.deleted);
                list.length = 0;
                list.push(...keep);
            }
        };
        def('label.new', ['x', 'y', 'text', 'xloc', 'yloc', 'color', 'style', 'textcolor', 'size', 'textalign', 'tooltip'], (a) => {
            const pt = a[0] && typeof a[0] === 'object' && 'index' in a[0] ? a[0] : null;
            const l = new PLabel(pt ? num(pt.index) : num(a[0]), pt ? num(pt.price) : num(a[1]), a[pt ? 1 : 2] ? String(a[pt ? 1 : 2]) : '',
                String(a[3] ?? 'xloc.bar_index'), String(a[4] ?? 'yloc.price'), a[5] === undefined ? hex(COLORS.blue) : toColor(a[5]),
                String(a[6] ?? 'label.style_label_down'), a[7] === undefined ? hex('#FFFFFF') : toColor(a[7]), String(a[8] ?? 'size.normal'));
            this.labels.push(l);
            trim(this.labels, this.maxLabels);
            return l;
        });
        const setter = <T>(fn: (o: T, v: any, w: any) => void) => (a: any[]) => {
            if (a[0] && typeof a[0] === 'object') {
                fn(a[0] as T, a[1], a[2]);
            }
            return NaN;
        };
        def('label.set_x', ['id', 'x'], setter<PLabel>((o, v) => { o.x = num(v); }));
        def('label.set_y', ['id', 'y'], setter<PLabel>((o, v) => { o.y = num(v); }));
        def('label.set_xy', ['id', 'x', 'y'], setter<PLabel>((o, v, w) => { o.x = num(v); o.y = num(w); }));
        def('label.set_text', ['id', 'text'], setter<PLabel>((o, v) => { o.text = isNa(v) ? '' : String(v); }));
        def('label.set_color', ['id', 'color'], setter<PLabel>((o, v) => { o.color = toColor(v); }));
        def('label.set_textcolor', ['id', 'textcolor'], setter<PLabel>((o, v) => { o.textColor = toColor(v); }));
        def('label.set_style', ['id', 'style'], setter<PLabel>((o, v) => { o.style = String(v); }));
        def('label.set_size', ['id', 'size'], setter<PLabel>((o, v) => { o.size = String(v); }));
        def('label.set_yloc', ['id', 'yloc'], setter<PLabel>((o, v) => { o.yloc = String(v); }));
        def('label.set_xloc', ['id', 'x', 'xloc'], setter<PLabel>((o, v, w) => { o.x = num(v); o.xloc = String(w); }));
        def('label.set_tooltip', ['id', 'tooltip'], () => NaN);
        def('label.set_textalign', ['id', 'textalign'], () => NaN);
        def('label.get_x', ['id'], (a) => (a[0] instanceof PLabel ? a[0].x : NaN));
        def('label.get_y', ['id'], (a) => (a[0] instanceof PLabel ? a[0].y : NaN));
        def('label.get_text', ['id'], (a) => (a[0] instanceof PLabel ? a[0].text : ''));
        def('label.delete', ['id'], setter<PLabel>((o) => { o.deleted = true; }));
        def('label.copy', ['id'], (a) => {
            if (!(a[0] instanceof PLabel)) {
                return NaN;
            }
            const c = Object.assign(Object.create(PLabel.prototype), a[0]) as PLabel;
            this.labels.push(c);
            return c;
        });

        def('line.new', ['x1', 'y1', 'x2', 'y2', 'xloc', 'extend', 'color', 'style', 'width'], (a) => {
            const p1 = a[0] && typeof a[0] === 'object' && 'index' in a[0] ? a[0] : null;
            const l = p1
                ? new PLine(num(p1.index), num(p1.price), num(a[1]?.index), num(a[1]?.price), String(a[2] ?? 'xloc.bar_index'),
                    String(a[3] ?? 'extend.none'), a[4] === undefined ? hex(COLORS.blue) : toColor(a[4]), String(a[5] ?? 'line.style_solid'), N(a[6], 1))
                : new PLine(num(a[0]), num(a[1]), num(a[2]), num(a[3]), String(a[4] ?? 'xloc.bar_index'), String(a[5] ?? 'extend.none'),
                    a[6] === undefined ? hex(COLORS.blue) : toColor(a[6]), String(a[7] ?? 'line.style_solid'), N(a[8], 1));
            this.lines.push(l);
            trim(this.lines, this.maxLines);
            return l;
        });
        def('line.set_x1', ['id', 'x'], setter<PLine>((o, v) => { o.x1 = num(v); }));
        def('line.set_x2', ['id', 'x'], setter<PLine>((o, v) => { o.x2 = num(v); }));
        def('line.set_y1', ['id', 'y'], setter<PLine>((o, v) => { o.y1 = num(v); }));
        def('line.set_y2', ['id', 'y'], setter<PLine>((o, v) => { o.y2 = num(v); }));
        def('line.set_xy1', ['id', 'x', 'y'], setter<PLine>((o, v, w) => { o.x1 = num(v); o.y1 = num(w); }));
        def('line.set_xy2', ['id', 'x', 'y'], setter<PLine>((o, v, w) => { o.x2 = num(v); o.y2 = num(w); }));
        def('line.set_color', ['id', 'color'], setter<PLine>((o, v) => { o.color = toColor(v); }));
        def('line.set_width', ['id', 'width'], setter<PLine>((o, v) => { o.width = num(v); }));
        def('line.set_style', ['id', 'style'], setter<PLine>((o, v) => { o.style = String(v); }));
        def('line.set_extend', ['id', 'extend'], setter<PLine>((o, v) => { o.extend = String(v); }));
        def('line.set_xloc', ['id', 'x1', 'x2', 'xloc'], (a) => {
            if (a[0] instanceof PLine) {
                a[0].x1 = num(a[1]);
                a[0].x2 = num(a[2]);
                a[0].xloc = String(a[3]);
            }
            return NaN;
        });
        def('line.get_x1', ['id'], (a) => (a[0] instanceof PLine ? a[0].x1 : NaN));
        def('line.get_x2', ['id'], (a) => (a[0] instanceof PLine ? a[0].x2 : NaN));
        def('line.get_y1', ['id'], (a) => (a[0] instanceof PLine ? a[0].y1 : NaN));
        def('line.get_y2', ['id'], (a) => (a[0] instanceof PLine ? a[0].y2 : NaN));
        def('line.get_price', ['id', 'x'], (a) => {
            const l = a[0];
            if (!(l instanceof PLine) || l.x2 === l.x1) {
                return l instanceof PLine ? l.y1 : NaN;
            }
            return l.y1 + ((l.y2 - l.y1) * (num(a[1]) - l.x1)) / (l.x2 - l.x1);
        });
        def('line.delete', ['id'], setter<PLine>((o) => { o.deleted = true; }));
        def('line.copy', ['id'], (a) => {
            if (!(a[0] instanceof PLine)) {
                return NaN;
            }
            const c = Object.assign(Object.create(PLine.prototype), a[0]) as PLine;
            this.lines.push(c);
            return c;
        });

        def('box.new', ['left', 'top', 'right', 'bottom', 'border_color', 'border_width', 'border_style', 'extend', 'xloc',
            'bgcolor', 'text', 'text_size', 'text_color'], (a) => {
            const b = new PBox(num(a[0]), num(a[1]), num(a[2]), num(a[3]), a[4] === undefined ? hex(COLORS.blue) : toColor(a[4]),
                a[9] === undefined ? hex(COLORS.blue) : toColor(a[9]), String(a[7] ?? 'extend.none'), String(a[8] ?? 'xloc.bar_index'),
                a[10] ? String(a[10]) : '', toColor(a[12]));
            this.boxes.push(b);
            trim(this.boxes, this.maxBoxes);
            return b;
        });
        def('box.set_left', ['id', 'left'], setter<PBox>((o, v) => { o.left = num(v); }));
        def('box.set_right', ['id', 'right'], setter<PBox>((o, v) => { o.right = num(v); }));
        def('box.set_top', ['id', 'top'], setter<PBox>((o, v) => { o.top = num(v); }));
        def('box.set_bottom', ['id', 'bottom'], setter<PBox>((o, v) => { o.bottom = num(v); }));
        def('box.set_lefttop', ['id', 'left', 'top'], setter<PBox>((o, v, w) => { o.left = num(v); o.top = num(w); }));
        def('box.set_rightbottom', ['id', 'right', 'bottom'], setter<PBox>((o, v, w) => { o.right = num(v); o.bottom = num(w); }));
        def('box.set_bgcolor', ['id', 'color'], setter<PBox>((o, v) => { o.bg = toColor(v); }));
        def('box.set_border_color', ['id', 'color'], setter<PBox>((o, v) => { o.border = toColor(v); }));
        def('box.set_text', ['id', 'text'], setter<PBox>((o, v) => { o.text = isNa(v) ? '' : String(v); }));
        def('box.set_text_color', ['id', 'text_color'], setter<PBox>((o, v) => { o.textColor = toColor(v); }));
        def('box.set_extend', ['id', 'extend'], setter<PBox>((o, v) => { o.extend = String(v); }));
        for (const n of ['box.set_border_width', 'box.set_border_style', 'box.set_text_size', 'box.set_text_halign',
            'box.set_text_valign', 'box.set_text_wrap', 'box.set_text_font_family', 'box.set_xloc']) {
            def(n, [], () => NaN, true);
        }
        def('box.get_left', ['id'], (a) => (a[0] instanceof PBox ? a[0].left : NaN));
        def('box.get_right', ['id'], (a) => (a[0] instanceof PBox ? a[0].right : NaN));
        def('box.get_top', ['id'], (a) => (a[0] instanceof PBox ? a[0].top : NaN));
        def('box.get_bottom', ['id'], (a) => (a[0] instanceof PBox ? a[0].bottom : NaN));
        def('box.delete', ['id'], setter<PBox>((o) => { o.deleted = true; }));

        // tables and line fills draw nothing here yet
        def('table.new', [], () => new Inert(), true);
        def('linefill.new', [], () => new Inert(), true);
        for (const prefix of ['table.', 'linefill.']) {
            for (const n of ['cell', 'delete', 'clear', 'set_position', 'set_bgcolor', 'set_border_color', 'set_border_width',
                'set_frame_color', 'set_frame_width', 'cell_set_text', 'cell_set_bgcolor', 'cell_set_text_color', 'cell_set_text_size',
                'cell_set_width', 'cell_set_height', 'cell_set_tooltip', 'cell_set_text_halign', 'cell_set_text_valign', 'merge_cells',
                'set_color']) {
                def(`${prefix}${n}`, [], () => NaN, true);
                B[`inert.${n}`] = B[`${prefix}${n}`];
            }
        }
        def('chart.point.from_index', ['index', 'price'], (a) => ({index: num(a[0]), price: num(a[1]), time: NaN}));
        def('chart.point.now', ['price'], (a) => ({index: this.bar, price: num(a[0]), time: this.times[this.bar]}));
        def('chart.point.from_time', ['time', 'price'], (a) => ({index: this.indexOfTime(num(a[0])), price: num(a[1]), time: num(a[0])}));
        def('chart.point.new', ['time', 'index', 'price'], (a) => ({index: num(a[1]), price: num(a[2]), time: num(a[0])}));

        // -- arrays --
        const arr = (v: any): any[] => (v instanceof PArray ? v.items : []);
        const newArr = (a: any[]) => new PArray(Array.from({length: Math.max(0, N(a[0], 0))}, () => (a[1] === undefined ? NaN : a[1])));
        for (const t of ['', '_float', '_int', '_bool', '_string', '_color', '_line', '_label', '_box', '_table', '_linefill']) {
            def(`array.new${t}`, ['size', 'initial_value'], newArr);
        }
        def('array.from', [], (a) => new PArray([...a]), true);
        def('array.size', ['id'], (a) => arr(a[0]).length);
        def('array.get', ['id', 'index'], (a) => {
            const xs = arr(a[0]);
            const i = num(a[1]);
            if (i < 0 || i >= xs.length) {
                throw new PineError(`Array index ${i} is out of bounds (size ${xs.length})`);
            }
            return xs[i];
        });
        def('array.set', ['id', 'index', 'value'], (a) => {
            const xs = arr(a[0]);
            const i = num(a[1]);
            if (i >= 0 && i < xs.length) {
                xs[i] = a[2];
            }
            return NaN;
        });
        def('array.push', ['id', 'value'], (a) => {
            arr(a[0]).push(a[1]);
            return NaN;
        });
        def('array.unshift', ['id', 'value'], (a) => {
            arr(a[0]).unshift(a[1]);
            return NaN;
        });
        def('array.pop', ['id'], (a) => arr(a[0]).pop() ?? NaN);
        def('array.shift', ['id'], (a) => arr(a[0]).shift() ?? NaN);
        def('array.insert', ['id', 'index', 'value'], (a) => {
            arr(a[0]).splice(num(a[1]), 0, a[2]);
            return NaN;
        });
        def('array.remove', ['id', 'index'], (a) => arr(a[0]).splice(num(a[1]), 1)[0] ?? NaN);
        def('array.clear', ['id'], (a) => {
            arr(a[0]).length = 0;
            return NaN;
        });
        def('array.first', ['id'], (a) => arr(a[0])[0] ?? NaN);
        def('array.last', ['id'], (a) => arr(a[0])[arr(a[0]).length - 1] ?? NaN);
        const nums = (v: any) => arr(v).map(num).filter((x) => !Number.isNaN(x));
        def('array.sum', ['id'], (a) => nums(a[0]).reduce((x, y) => x + y, 0));
        def('array.avg', ['id'], (a) => {
            const xs = nums(a[0]);
            return xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : NaN;
        });
        def('array.max', ['id', 'nth'], (a) => {
            const xs = nums(a[0]).sort((x, y) => y - x);
            return xs[N(a[1], 0)] ?? NaN;
        });
        def('array.min', ['id', 'nth'], (a) => {
            const xs = nums(a[0]).sort((x, y) => x - y);
            return xs[N(a[1], 0)] ?? NaN;
        });
        def('array.median', ['id'], (a) => {
            const xs = nums(a[0]).sort((x, y) => x - y);
            if (!xs.length) {
                return NaN;
            }
            const m = Math.floor(xs.length / 2);
            return xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2;
        });
        def('array.stdev', ['id'], (a) => {
            const xs = nums(a[0]);
            if (!xs.length) {
                return NaN;
            }
            const mean = xs.reduce((x, y) => x + y, 0) / xs.length;
            return Math.sqrt(xs.reduce((x, y) => x + (y - mean) ** 2, 0) / xs.length);
        });
        def('array.includes', ['id', 'value'], (a) => arr(a[0]).some((x) => this.equal(x, a[1])));
        def('array.indexof', ['id', 'value'], (a) => arr(a[0]).findIndex((x) => this.equal(x, a[1])));
        def('array.lastindexof', ['id', 'value'], (a) => {
            const xs = arr(a[0]);
            for (let i = xs.length - 1; i >= 0; i--) {
                if (this.equal(xs[i], a[1])) {
                    return i;
                }
            }
            return -1;
        });
        def('array.sort', ['id', 'order'], (a) => {
            const desc = a[1] === 'order.descending';
            arr(a[0]).sort((x, y) => (desc ? num(y) - num(x) : num(x) - num(y)));
            return NaN;
        });
        def('array.reverse', ['id'], (a) => {
            arr(a[0]).reverse();
            return NaN;
        });
        def('array.copy', ['id'], (a) => new PArray([...arr(a[0])]));
        def('array.slice', ['id', 'index_from', 'index_to'], (a) => new PArray(arr(a[0]).slice(num(a[1]), num(a[2]))));
        def('array.concat', ['id1', 'id2'], (a) => {
            arr(a[0]).push(...arr(a[1]));
            return a[0];
        });
        def('array.fill', ['id', 'value', 'index_from', 'index_to'], (a) => {
            const xs = arr(a[0]);
            xs.fill(a[1], N(a[2], 0), a[3] === undefined ? xs.length : num(a[3]));
            return NaN;
        });
        def('array.join', ['id', 'separator'], (a) => arr(a[0]).map((x) => fmt(x)).join(a[1] ?? ''));
        def('array.abs', ['id'], (a) => new PArray(arr(a[0]).map((x) => Math.abs(num(x)))));
        def('array.range', ['id'], (a) => {
            const xs = nums(a[0]);
            return xs.length ? Math.max(...xs) - Math.min(...xs) : NaN;
        });

        return B;
    }
}
