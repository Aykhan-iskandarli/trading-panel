import {IBar} from '../../chart';
import {IFillDef, IInputDef, IInputValue, ITechnicalDef} from '../technicals/types';
import {IStmt} from './ast';
import {pineVersion} from './lexer';
import {parse} from './parser';
import {IPineResult, PineRuntime} from './runtime';

// A published open-source Pine script, kept with its author and licence.
export interface IPineScript {
    id: string;             // our id: pine_<name>
    name: string;
    author: string;
    likes?: number;
    license: string;
    tvId?: string;          // TradingView's PUB;... id
    source: string;
}

const SOURCES = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4'];

// Trial bars: a few hundred hourly candles, enough for scripts to show what they draw.
const probeBars = (): IBar[] => Array.from({length: 400}, (_, i) => {
    const base = 100 + 8 * Math.sin(i / 25) + 3 * Math.sin(i / 7) + i * 0.01;
    const open = base + Math.sin(i * 1.7) * 0.6;
    const close = base + Math.cos(i * 1.3) * 0.6;
    return {time: 1735689600 + i * 3600, open, high: Math.max(open, close) + 0.5, low: Math.min(open, close) - 0.5,
        close, volume: 1000 + (i % 9) * 120, complete: true};
});

const mostCommon = (xs: (string | null)[]): string | null => {
    const count = new Map<string, number>();
    for (const x of xs) {
        if (x && !x.endsWith(', 0)')) {
            count.set(x, (count.get(x) ?? 0) + 1);
        }
    }
    let best: string | null = null;
    let n = 0;
    for (const [k, v] of count) {
        if (v > n) {
            best = k;
            n = v;
        }
    }
    return best;
};

export interface IPineCompiled {
    def: ITechnicalDef | null;
    error: string | null;
}

const runScript = (prog: IStmt[], bars: IBar[], version: number, inputs?: Record<string, IInputValue>): IPineResult =>
    new PineRuntime(prog, bars, {version, inputs: inputs as Record<string, number | string> | undefined}).run();

export function compilePine(script: IPineScript): IPineCompiled {
    const version = pineVersion(script.source);
    let prog: IStmt[];
    let probe: IPineResult;
    try {
        prog = parse(script.source);
        probe = runScript(prog, probeBars(), version);
    } catch (e) {
        return {def: null, error: (e as Error).message};
    }

    const inputs: IInputDef[] = [];
    for (const i of probe.inputs) {
        if (i.type === 'int' || i.type === 'float') {
            inputs.push({key: i.key, label: i.title, type: i.type, default: Number(i.def), min: i.min, step: i.step});
        } else if (i.type === 'bool') {
            inputs.push({key: i.key, label: i.title, type: 'bool', default: i.def ? 'Yes' : 'No'});
        } else if (i.type === 'source') {
            inputs.push({key: i.key, label: i.title, type: 'source', default: String(i.def), options: SOURCES});
        } else if (i.type === 'string' && i.options?.length) {
            inputs.push({key: i.key, label: i.title, type: 'select', default: String(i.def), options: i.options});
        }
    }
    const fills: IFillDef[] = probe.fills.map((f) => ({key: f.key, label: f.title, from: f.from, to: f.to,
        color: mostCommon(f.colors) ?? 'rgba(33, 150, 243, 0.15)'}));

    const def: ITechnicalDef = {
        id: script.id,
        name: script.name,
        short: probe.short.length > 28 ? `${probe.short.slice(0, 27)}…` : probe.short,
        placement: probe.overlay ? 'overlay' : 'pane',
        precision: probe.precision,
        author: script.author,
        inputs,
        plots: probe.plots.map((p) => ({key: p.key, label: p.title, color: p.color, kind: p.kind, width: p.width})),
        levels: probe.hlines.map((h) => ({value: h.value, color: h.color, label: h.title})),
        fills,
        marks: probe.overlay,
        compute: (bars, inp) => {
            try {
                const r = runScript(prog, bars, version, inp);
                return {
                    values: Object.fromEntries(r.plots.map((p) => [p.key, p.values])),
                    colors: Object.fromEntries(r.plots.map((p) => [p.key, p.colors])),
                    shapes: r.shapes,
                };
            } catch (e) {
                console.warn(`${script.name}: ${(e as Error).message}`);
                return {values: {}};
            }
        },
    };
    return {def, error: null};
}
