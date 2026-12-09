import colors from 'assets/styles/abstracts/color';
import {
    IDrawing,
    IDrawingDefaults,
    IDrawingOptions,
    IDrawingPoint,
    IDrawingStyle,
    IDrawingType,
    ILevelStyle,
    IPositionSettings,
    IVisibilityKey,
} from './drawings';

// Clicks needed to place a drawing (long / short: one click, the rest gets default sizes).
export const POINTS_NEEDED: Record<IDrawingType, number> = {
    trendline: 2, ray: 2, infoline: 2, extended: 2, trendangle: 2, hline: 1, hray: 1, vline: 1, crossline: 1, channel: 3,
    fib: 2, fibext: 3, long: 1, short: 1, gann: 2,
    pricerange: 2, daterange: 2, datepricerange: 2,
    rect: 2, circle: 2, triangle: 3, arrow: 2,
    abc: 4, xabcd: 5, abcd: 4, trianglepattern: 4, headshoulders: 7, elliott: 6,
    brush: 2, highlighter: 2, emoji: 1,
    text: 1, callout: 2, pricelabel: 1, arrowup: 1, arrowdown: 1,
    flattop: 3, disjoint: 4, pitchfork: 3, schiff: 3, modschiff: 3, insidepitchfork: 3,
    fibchannel: 3, fibtimezone: 2, fibfan: 2, fibtime: 3, fibcircles: 2, fibspiral: 2, fibarcs: 2, fibwedge: 3, pitchfan: 3,
    gannsquarefixed: 2, gannsquare: 2, gannfan: 2,
    cypher: 5, threedrives: 7, elliotttriangle: 6, elliottdouble: 4, elliotttriple: 6,
    cycliclines: 2, timecycles: 2, sineline: 2,
    forecast: 2, sector: 3,
    arrowmarker: 2, rotatedrect: 3, ellipse: 2, arc: 3, curve: 3, doublecurve: 3,
    note: 1, pricenote: 2, pin: 1, comment: 1, signpost: 1, flagmark: 1,
};

// Levels the other Fibonacci tools start with (TradingView's defaults).
export const TOOL_LEVELS: Partial<Record<IDrawingType, number[]>> = {
    fibchannel: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618],
    fibfan: [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1],
    fibtime: [0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.382, 2.618],
    fibcircles: [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618],
    fibarcs: [0.236, 0.382, 0.5, 0.618, 0.786, 1],
    fibwedge: [0.236, 0.382, 0.5, 0.618, 0.786, 1],
    pitchfan: [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1],
};
// Tools whose levels are edited in the bar and the settings window.
export const LEVEL_TOOLS: IDrawingType[] = ['fib', 'fibext', 'gann', ...(Object.keys(TOOL_LEVELS) as IDrawingType[])];

// TradingView's default Fibonacci retracement levels.
export const DEFAULT_FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
// TradingView's trend-based Fib extension levels (projected from the third point).
export const FIBEXT_LEVELS = [0, 0.382, 0.5, 0.618, 1, 1.272, 1.618, 2, 2.618];
// TradingView's full Gann box levels (old drawings without their own levels use these).
export const GANN_LEVELS = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1];
// New Gann boxes: the user's own setup — top, middle (0.5), bottom; no time levels, fill or angles.
export const DEFAULT_GANN = {levels: [0, 0.5, 1], timeLevels: false, background: false, angles: false};
// One colour per level, the order TradingView uses.
export const LEVEL_COLORS = ['#787b86', '#f23645', '#ff9800', '#4caf50', '#089981', '#00bcd4', '#787b86',
    '#2962ff', '#f23645', '#9c27b0', '#e91e63'];

export const PRESET_COLORS = ['#2962ff', '#f23645', '#089981', '#ff9800', '#9c27b0', '#00bcd4', '#ffeb3b', '#e0e3eb'];

export const DEFAULT_STYLE: Record<IDrawingType, IDrawingStyle> = {
    trendline: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    ray: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    extended: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    hline: {color: '#ff9800', width: 1, line: 'solid', fill: null},
    hray: {color: '#ff9800', width: 1, line: 'solid', fill: null},
    vline: {color: '#9c27b0', width: 1, line: 'solid', fill: null},
    fib: {color: '#787b86', width: 1, line: 'dashed', fill: null},
    long: {color: colors.bull, width: 1, line: 'solid', fill: null},
    short: {color: colors.bear, width: 1, line: 'solid', fill: null},
    gann: {color: '#ff9800', width: 1, line: 'solid', fill: null},
    rect: {color: '#9c27b0', width: 1, line: 'solid', fill: 'rgba(156, 39, 176, 0.18)'},
    abc: {color: '#3d85c6', width: 2, line: 'solid', fill: null},
    xabcd: {color: '#2962ff', width: 2, line: 'solid', fill: 'rgba(41, 98, 255, 0.2)'},
    abcd: {color: '#089981', width: 2, line: 'solid', fill: null},
    trianglepattern: {color: '#9c27b0', width: 2, line: 'solid', fill: 'rgba(156, 39, 176, 0.2)'},
    headshoulders: {color: '#089981', width: 2, line: 'solid', fill: 'rgba(8, 153, 129, 0.2)'},
    elliott: {color: '#3d85c6', width: 2, line: 'solid', fill: null},
    brush: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    highlighter: {color: 'rgba(255, 235, 59, 0.4)', width: 6, line: 'solid', fill: null},
    emoji: {color: '#ffffff', width: 1, line: 'solid', fill: null},
    text: {color: '#e0e3eb', width: 1, line: 'solid', fill: null},
    infoline: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    trendangle: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    crossline: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    channel: {color: '#2962ff', width: 2, line: 'solid', fill: 'rgba(41, 98, 255, 0.12)'},
    fibext: {color: '#787b86', width: 1, line: 'dashed', fill: null},
    pricerange: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    daterange: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    datepricerange: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    circle: {color: '#ff9800', width: 2, line: 'solid', fill: 'rgba(255, 152, 0, 0.15)'},
    triangle: {color: '#089981', width: 2, line: 'solid', fill: 'rgba(8, 153, 129, 0.15)'},
    arrow: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    callout: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    pricelabel: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    arrowup: {color: '#089981', width: 1, line: 'solid', fill: null},
    arrowdown: {color: '#f23645', width: 1, line: 'solid', fill: null},
    flattop: {color: '#2962ff', width: 2, line: 'solid', fill: 'rgba(41, 98, 255, 0.12)'},
    disjoint: {color: '#2962ff', width: 2, line: 'solid', fill: 'rgba(41, 98, 255, 0.12)'},
    pitchfork: {color: '#f23645', width: 2, line: 'solid', fill: 'rgba(242, 54, 69, 0.08)'},
    schiff: {color: '#ff9800', width: 2, line: 'solid', fill: 'rgba(255, 152, 0, 0.08)'},
    modschiff: {color: '#089981', width: 2, line: 'solid', fill: 'rgba(8, 153, 129, 0.08)'},
    insidepitchfork: {color: '#9c27b0', width: 2, line: 'solid', fill: 'rgba(156, 39, 176, 0.08)'},
    fibchannel: {color: '#787b86', width: 1, line: 'solid', fill: null},
    fibtimezone: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    fibfan: {color: '#787b86', width: 1, line: 'solid', fill: null},
    fibtime: {color: '#787b86', width: 1, line: 'solid', fill: null},
    fibcircles: {color: '#787b86', width: 1, line: 'solid', fill: null},
    fibspiral: {color: '#f23645', width: 1, line: 'solid', fill: null},
    fibarcs: {color: '#787b86', width: 1, line: 'solid', fill: null},
    fibwedge: {color: '#787b86', width: 1, line: 'solid', fill: null},
    pitchfan: {color: '#787b86', width: 1, line: 'solid', fill: null},
    gannsquarefixed: {color: '#ff9800', width: 1, line: 'solid', fill: null},
    gannsquare: {color: '#ff9800', width: 1, line: 'solid', fill: null},
    gannfan: {color: '#ff9800', width: 1, line: 'solid', fill: null},
    cypher: {color: '#2962ff', width: 2, line: 'solid', fill: 'rgba(41, 98, 255, 0.2)'},
    threedrives: {color: '#089981', width: 2, line: 'solid', fill: null},
    elliotttriangle: {color: '#ff9800', width: 2, line: 'solid', fill: null},
    elliottdouble: {color: '#089981', width: 2, line: 'solid', fill: null},
    elliotttriple: {color: '#9c27b0', width: 2, line: 'solid', fill: null},
    cycliclines: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    timecycles: {color: '#9c27b0', width: 1, line: 'solid', fill: null},
    sineline: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    forecast: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    sector: {color: '#00bcd4', width: 1, line: 'solid', fill: 'rgba(0, 188, 212, 0.15)'},
    arrowmarker: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    rotatedrect: {color: '#9c27b0', width: 1, line: 'solid', fill: 'rgba(156, 39, 176, 0.18)'},
    ellipse: {color: '#ff9800', width: 2, line: 'solid', fill: 'rgba(255, 152, 0, 0.15)'},
    arc: {color: '#e91e63', width: 2, line: 'solid', fill: 'rgba(233, 30, 99, 0.15)'},
    curve: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    doublecurve: {color: '#2962ff', width: 2, line: 'solid', fill: null},
    note: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    pricenote: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    pin: {color: '#f23645', width: 1, line: 'solid', fill: null},
    comment: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    signpost: {color: '#2962ff', width: 1, line: 'solid', fill: null},
    flagmark: {color: '#f23645', width: 1, line: 'solid', fill: null},
};

// Tools with a fill colour (the editor's swatches also tint the fill).
export const FILL_TYPES: IDrawingType[] = ['rect', 'circle', 'triangle', 'channel', 'flattop', 'disjoint', 'pitchfork', 'schiff',
    'modschiff', 'insidepitchfork', 'sector', 'rotatedrect', 'ellipse', 'arc', 'gannsquarefixed', 'gannsquare'];
// Tools with their own text (Text tab / text field in the bar).
export const TEXT_TOOLS: IDrawingType[] = ['text', 'callout', 'arrowup', 'arrowdown', 'note', 'pin', 'comment', 'signpost',
    'arrowmarker', 'ellipse'];
// Placed, these open their settings on the Text tab straight away (TradingView).
export const WRITE_FIRST: IDrawingType[] = ['text', 'note', 'pin', 'comment', 'signpost', 'callout'];
// Freehand tools: the pointer's path while the button is held, thinned to at most this many points.
export const FREEHAND_TOOLS: IDrawingType[] = ['brush', 'highlighter'];
export const FREEHAND_MAX_POINTS = 300;

// The emoji the next 'emoji' drawing gets (picked in the toolbar's list).
let nextEmoji = '😀';
export const setNextEmoji = (emoji: string): void => {
    nextEmoji = emoji;
};

export const newDrawingId = (): string => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// What a tool looks like out of the box (chart settings give the Fib / Gann levels).
const factoryParts = (type: IDrawingType, defaults: IDrawingDefaults) => ({
    style: {...DEFAULT_STYLE[type]},
    levels: type === 'fib' ? [...defaults.fibLevels] : type === 'gann' ? [...defaults.gann.levels]
        : type === 'fibext' ? [...FIBEXT_LEVELS] : TOOL_LEVELS[type] ? [...TOOL_LEVELS[type] as number[]] : null,
    levelStyles: null as ILevelStyle[] | null,
    options: (type === 'gann'
        ? {timeLevels: defaults.gann.timeLevels, background: defaults.gann.background, angles: defaults.gann.angles}
        : null) as IDrawingOptions | null,
});

export const createDrawing = (type: IDrawingType, instrument: string, points: IDrawingPoint[],
                              defaults: IDrawingDefaults): IDrawing => {
    const parts = factoryParts(type, defaults);
    const template = readToolTemplate(type);
    const position = type === 'long' || type === 'short' ? {...readPositionDefaults(instrument)} : null;
    const options = template?.options || position ? {...parts.options, ...template?.options, ...position} : parts.options;
    return {
        id: newDrawingId(),
        instrument,
        type,
        points,
        style: template ? {...template.style} : parts.style,
        text: type === 'emoji' ? nextEmoji : TEXT_TOOLS.includes(type) ? '' : null,
        levels: template?.levels ? [...template.levels] : parts.levels,
        levelStyles: template?.levelStyles ? template.levelStyles.map((l) => ({...l})) : null,
        options,
        locked: false,
        hidden: false,
        created: Math.floor(Date.now() / 1000),
    };
};

// "Reset settings": the tool's own defaults, same place and text.
export const resetDrawing = (d: IDrawing, defaults: IDrawingDefaults): IDrawing => {
    const parts = factoryParts(d.type, defaults);
    const position = d.type === 'long' || d.type === 'short' ? {...drawingPosition(d)} : null;
    return {...d, ...parts, options: position ? {...parts.options, ...position} : parts.options};
};

// ---- "Template: save as default" per tool ----------------------------------------------------------

interface IToolTemplate {
    style: IDrawingStyle;
    levels: number[] | null;
    levelStyles: ILevelStyle[] | null;
    options: IDrawingOptions | null;
}

const TEMPLATE_KEY = 'zen.drawingTemplates';
// Account / risk / lot stay per symbol (see savePositionDefaults), not in the tool's look.
const PER_SYMBOL: (keyof IDrawingOptions)[] = ['account', 'risk', 'riskInCash', 'lotSize'];

const readTemplates = (): Partial<Record<IDrawingType, IToolTemplate>> => {
    try {
        return JSON.parse(localStorage.getItem(TEMPLATE_KEY) ?? '{}') ?? {};
    } catch {
        return {};
    }
};

export const readToolTemplate = (type: IDrawingType): IToolTemplate | null => readTemplates()[type] ?? null;

export const saveToolTemplate = (d: IDrawing): void => {
    const options = d.options ? {...d.options} : null;
    if (options) {
        PER_SYMBOL.forEach((k) => delete options[k]);
    }
    const all = readTemplates();
    all[d.type] = {style: {...d.style}, levels: d.levels, levelStyles: d.levelStyles ?? null, options};
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(all));
};

export const clearToolTemplate = (type: IDrawingType): void => {
    const all = readTemplates();
    delete all[type];
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(all));
};

// Any colour as rgba with the given alpha (#rgb, #rrggbb, rgb(), rgba()).
export const withAlpha = (color: string, alpha: number): string => {
    const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
    if (hex) {
        let h = hex[1];
        if (h.length === 3) {
            h = h.split('').map((c) => c + c).join('');
        }
        const n = parseInt(h.slice(0, 6), 16);
        return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
    }
    const rgb = color.match(/rgba?\(([^,]+),([^,]+),([^,)]+)/i);
    return rgb ? `rgba(${rgb[1].trim()}, ${rgb[2].trim()}, ${rgb[3].trim()}, ${alpha})` : color;
};

// Perceived brightness 0..1 of a hex / rgb colour (to pick dark or light text over it).
export const luminance = (color: string): number => {
    const rgba = withAlpha(color, 1).match(/rgba\((\d+), (\d+), (\d+)/);
    if (!rgba) {
        return 0;
    }
    const [r, g, b] = [rgba[1], rgba[2], rgba[3]].map(Number);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

// "0, 0.5, 0.618" -> sorted unique numbers; null when something is not a number.
export const parseLevels = (raw: string): number[] | null => {
    const values = raw.split(/[,;\s]+/).filter(Boolean).map(Number);
    if (!values.length || values.some((v) => !Number.isFinite(v))) {
        return null;
    }
    return [...new Set(values)].sort((a, b) => a - b).slice(0, 24);
};

// ---- long / short position settings -------------------------------------------------------------

// TradingView's defaults: 10 000 account, 1% risk. The last used ones go to new positions of the same symbol.
export const DEFAULT_POSITION: IPositionSettings = {account: 10000, risk: 1, riskInCash: false, lotSize: 1};
const POSITION_KEY = 'zen.positionDefaults';

// Contract size per 1.0 price move: a standard lot for spot, the CME multiplier for micros.
const LOT_SIZES: Record<string, number> = {
    XAU_USD: 100, XAU_EUR: 100, XAG_USD: 5000, XCU_USD: 25000,
    MGC1: 10, SIL1: 1000, MHG1: 2500,
};
export const defaultLotSize = (instrument: string): number => {
    if (LOT_SIZES[instrument]) {
        return LOT_SIZES[instrument];
    }
    return /^[A-Z]{3}_[A-Z]{3}$/.test(instrument) && !/^(BTC|ETH)_/.test(instrument) ? 100000 : 1;
};

const positive = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : fallback);

export const positionSettings = (options: IDrawingOptions | null | undefined): IPositionSettings => ({
    account: positive(options?.account, DEFAULT_POSITION.account),
    risk: positive(options?.risk, DEFAULT_POSITION.risk),
    riskInCash: options?.riskInCash ?? DEFAULT_POSITION.riskInCash,
    lotSize: positive(options?.lotSize, DEFAULT_POSITION.lotSize),
});

export const readPositionDefaults = (instrument: string): IPositionSettings => {
    let saved: Partial<IPositionSettings> | null = null;
    try {
        saved = JSON.parse(localStorage.getItem(POSITION_KEY) ?? 'null')?.[instrument] ?? null;
    } catch {
        saved = null;
    }
    return positionSettings({lotSize: defaultLotSize(instrument), ...saved});
};

export const savePositionDefaults = (instrument: string, s: IPositionSettings): void => {
    let all: Record<string, IPositionSettings> = {};
    try {
        all = JSON.parse(localStorage.getItem(POSITION_KEY) ?? '{}') ?? {};
    } catch {
        all = {};
    }
    localStorage.setItem(POSITION_KEY, JSON.stringify({...all, [instrument]: s}));
};

export interface IPositionStats {
    qty: number;
    riskCash: number;
    rr: number;
    targetPnl: number;
    stopPnl: number;
    targetAmount: number;    // account after the target is hit
    stopAmount: number;      // account after the stop is hit
    openPnl: number | null;  // at the last close, null when it is unknown
}

// Qty = cash at risk / (entry-stop distance x lot size), like TradingView.
export const positionStats = (long: boolean, entry: number, stop: number, target: number,
                              s: IPositionSettings, last: number | null): IPositionStats => {
    const riskCash = s.riskInCash ? s.risk : (s.account * s.risk) / 100;
    const distance = Math.abs(entry - stop);
    const qty = distance > 0 ? riskCash / (distance * s.lotSize) : 0;
    const sign = long ? 1 : -1;
    const pnl = (price: number) => (price - entry) * sign * qty * s.lotSize;
    const targetPnl = pnl(target);
    const stopPnl = pnl(stop);
    return {
        qty,
        riskCash,
        rr: distance > 0 ? Math.abs(target - entry) / distance : 0,
        targetPnl,
        stopPnl,
        targetAmount: s.account + targetPnl,
        stopAmount: s.account + stopPnl,
        openPnl: last === null ? null : pnl(last),
    };
};

// Money with up to 2 decimals and thousands separators: 50 221.5 -> "50,221.5"
export const formatMoney = (v: number): string => v.toLocaleString('en-US', {maximumFractionDigits: 2});

// Qty: whole numbers when large, more decimals when small (crypto / big contracts).
export const formatQty = (v: number): string => {
    const digits = v >= 100 ? 0 : v >= 1 ? 2 : 4;
    return v.toLocaleString('en-US', {maximumFractionDigits: digits});
};

// A drawing's position settings; old positions without their own fall back to the symbol's lot size.
export const drawingPosition = (d: IDrawing): IPositionSettings =>
    positionSettings({lotSize: defaultLotSize(d.instrument), ...d.options});

// ---- Fibonacci templates -------------------------------------------------------------------------

export type IFibTemplateId = 'classic' | 'extension' | 'ote';

interface IFibTemplate {
    id: IFibTemplateId;
    levels: number[];
    colors: Record<string, string>;   // level -> colour; zones of one meaning share a colour
}

const RANGE = '#787b86';
export const FIB_TEMPLATES: IFibTemplate[] = [
    {id: 'classic', levels: DEFAULT_FIB_LEVELS, colors: {}},
    {
        // Drawn over the accumulation range (1 = first point, 0 = second): sweep / entry under 0,
        // SL at -0.41, TP1 at 1.47-1.55, the main targets at 2.26-2.64.
        id: 'extension',
        levels: [-0.41, -0.29, -0.25, -0.21, 0, 1, 1.47, 1.55, 2.26, 2.56, 2.64],
        colors: {
            '-0.41': '#f23645', '-0.29': '#ff9800', '-0.25': '#ff9800', '-0.21': '#ff9800',
            '0': RANGE, '1': RANGE, '1.47': '#089981', '1.55': '#089981',
            '2.26': '#2962ff', '2.56': '#2962ff', '2.64': '#2962ff',
        },
    },
    {
        // Drawn over the impulse: the two deep clusters are the entry zone, the upper two partials / exit.
        id: 'ote',
        levels: [0, 0.109, 0.127, 0.145, 0.214, 0.232, 0.25, 0.618, 0.636, 0.654, 0.786, 0.804, 0.822, 1],
        colors: {
            '0': RANGE, '1': RANGE,
            '0.109': '#9c27b0', '0.127': '#9c27b0', '0.145': '#9c27b0',
            '0.214': '#e91e63', '0.232': '#e91e63', '0.25': '#e91e63',
            '0.618': '#00bcd4', '0.636': '#00bcd4', '0.654': '#00bcd4',
            '0.786': '#089981', '0.804': '#089981', '0.822': '#089981',
        },
    },
];

const sameLevels = (a: number[], b: number[]): boolean => {
    const x = [...a].sort((u, v) => u - v);
    const y = [...b].sort((u, v) => u - v);
    return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) < 1e-9);
};

// Which template these levels are exactly (null = the user's own set).
export const fibTemplateOf = (levels: number[]): IFibTemplateId | null =>
    FIB_TEMPLATES.find((t) => sameLevels(t.levels, levels))?.id ?? null;

// Colour of each level (sorted ascending): the template's zone colours, else TradingView's order.
export const fibLevelColors = (sorted: number[]): string[] => {
    const id = fibTemplateOf(sorted);
    const template = FIB_TEMPLATES.find((t) => t.id === id && t.id !== 'classic');
    return sorted.map((level, i) => template?.colors[String(level)] ?? LEVEL_COLORS[i % LEVEL_COLORS.length]);
};

export const FIB_OLD_DEFAULT: IDrawingOptions = {background: true, extendLeft: false, extendRight: false};

// ---- levels with colours and switches ------------------------------------------------------------

// The drawing's levels, lowest first: its own colours / switches, else template / TradingView colours.
export const resolveLevels = (d: IDrawing): ILevelStyle[] => {
    if (d.levelStyles?.length) {
        return [...d.levelStyles].sort((a, b) => a.value - b.value);
    }
    const fallback = d.type === 'gann' ? GANN_LEVELS : d.type === 'fibext' ? FIBEXT_LEVELS : TOOL_LEVELS[d.type] ?? DEFAULT_FIB_LEVELS;
    const values = [...(d.levels?.length ? d.levels : fallback)]
        .sort((a, b) => a - b);
    const colors = d.type === 'gann' ? values.map(() => d.style.color) : fibLevelColors(values);
    return values.map((value, i) => ({value, color: colors[i], visible: true}));
};

// New level values typed in the bar: colours already chosen stay with their value.
export const withLevelValues = (d: IDrawing, values: number[]): IDrawing => {
    if (!d.levelStyles?.length) {
        return {...d, levels: values};
    }
    const old = d.levelStyles;
    const levelStyles = values.map((value, i) => old.find((l) => Math.abs(l.value - value) < 1e-9)
        ?? {value, color: d.type === 'gann' ? d.style.color : LEVEL_COLORS[i % LEVEL_COLORS.length], visible: true});
    return {...d, levels: values, levelStyles};
};

// ---- visibility per timeframe --------------------------------------------------------------------

export const VISIBILITY_KEYS: IVisibilityKey[] = ['visMinutes', 'visHours', 'visDays', 'visWeeks'];

export const visibilityKeyOf = (tf: string): IVisibilityKey => {
    if (tf.startsWith('H')) {
        return 'visHours';
    }
    if (tf === 'D') {
        return 'visDays';
    }
    return tf === 'W' ? 'visWeeks' : 'visMinutes';
};

export const visibleOnTf = (d: IDrawing, tf: string | null): boolean => !tf || d.options?.[visibilityKeyOf(tf)] !== false;

// "2d 4h", "3h 15m", "45m" for a time span in seconds.
export const formatSpan = (seconds: number): string => {
    const s = Math.abs(Math.round(seconds));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (d) {
        return h ? `${d}d ${h}h` : `${d}d`;
    }
    if (h) {
        return m ? `${h}h ${m}m` : `${h}h`;
    }
    return `${m}m`;
};
