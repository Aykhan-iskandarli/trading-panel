import {IBar} from '../../chart';
import {highest, IMaType, ISeriesValues, ISource, lowest, ma, source} from './math';
import {IInputDef, IInputValue, ILevelDef, IPlotDef, ITechnicalDef} from './types';

// Shared pieces of the indicator definitions: inputs, plots, levels, input readers, periods.
export const SOURCES: ISource[] = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'];
export const MA_TYPES: IMaType[] = ['SMA', 'EMA', 'WMA', 'RMA', 'HMA'];
export const BLUE = '#2962FF';
export const ORANGE = '#FF6D00';
export const PURPLE = '#7E57C2';
export const GREEN = '#089981';
export const RED = '#F23645';
export const GREY = '#787B86';

export const len = (key = 'length', def = 14, label = 'Length'): IInputDef => ({key, label, type: 'int', default: def, min: 1});
export const src = (def: ISource = 'close'): IInputDef => ({key: 'source', label: 'Source', type: 'source', default: def, options: SOURCES});
export const mult = (key: string, label: string, def: number): IInputDef => ({key, label, type: 'float', default: def, min: 0, step: 0.1});
export const line = (key: string, label: string, color: string, width = 1): IPlotDef => ({key, label, color, kind: 'line', width});
export const level = (value: number, label = String(value)): ILevelDef => ({value, color: GREY, label});

export const n = (inp: Record<string, IInputValue>, key: string): number => Math.max(1, Math.round(Number(inp[key])) || 1);
export const f = (inp: Record<string, IInputValue>, key: string): number => Number(inp[key]) || 0;
export const s = (bars: IBar[], inp: Record<string, IInputValue>): number[] => source(bars, inp.source as ISource);

// ---- trading day / week / month in New York (17:00 roll, as the FX and metals sessions) --------------

export const nyDate = new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric'});
export const dayCache = new Map<number, string>();
// The trading day a bar belongs to: the NY calendar day of (time + 7h), so 17:00 NY starts the next day.
export const tradingDay = (t: number): string => {
    const hour = Math.floor(t / 3600);
    let key = dayCache.get(hour);
    if (key === undefined) {
        key = nyDate.format(new Date((hour * 3600 + 7 * 3600) * 1000));
        dayCache.set(hour, key);
    }
    return key;
};
export const dayIndex = (key: string): number => {
    const [m, d, y] = key.split('/').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};
export type IPeriod = 'day' | 'week' | 'month';
export const periodKey = (t: number, p: IPeriod): string => {
    const day = tradingDay(t);
    if (p === 'day') {
        return day;
    }
    if (p === 'month') {
        const [m, , y] = day.split('/');
        return `${y}-${m}`;
    }
    return String(Math.floor((dayIndex(day) + 3) / 7));   // weeks from Monday
};

// ---- definitions --------------------------------------------------------------------------------

export const maDef = (id: string, name: string, short: string, type: IMaType, def: number, color: string): ITechnicalDef => ({
    id, name, short, placement: 'overlay',
    inputs: [len('length', def), src()],
    plots: [line('ma', short, color)],
    compute: (bars, inp) => ({values: {ma: ma(s(bars, inp), n(inp, 'length'), type)}}),
});

export const bands = (basis: ISeriesValues, width: ISeriesValues, k: number) => ({
    basis,
    upper: basis.map((b, i) => (b === null || width[i] === null ? null : b + k * (width[i] as number))),
    lower: basis.map((b, i) => (b === null || width[i] === null ? null : b - k * (width[i] as number))),
});

export const stoch = (close: ISeriesValues, high: ISeriesValues, low: ISeriesValues, length: number): ISeriesValues => {
    const hh = highest(high, length);
    const ll = lowest(low, length);
    return close.map((c, i) => {
        const h = hh[i];
        const l = ll[i];
        if (c === null || h === null || l === null) {
            return null;
        }
        return h === l ? 0 : (100 * (c - l)) / (h - l);
    });
};
