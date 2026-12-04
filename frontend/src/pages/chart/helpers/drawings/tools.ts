import colors from 'assets/styles/abstracts/color';
import {IDrawing, IDrawingDefaults, IDrawingPoint, IDrawingStyle, IDrawingType} from './drawings';

// Clicks needed to place a drawing (long / short: one click, the rest gets default sizes).
export const POINTS_NEEDED: Record<IDrawingType, number> = {
    trendline: 2, ray: 2, extended: 2, hline: 1, hray: 1, vline: 1,
    fib: 2, long: 1, short: 1, gann: 2, rect: 2, abc: 4, text: 1,
};

// TradingView's default Fibonacci retracement levels.
export const DEFAULT_FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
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
    text: {color: '#e0e3eb', width: 1, line: 'solid', fill: null},
};

export const newDrawingId = (): string => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const createDrawing = (type: IDrawingType, instrument: string, points: IDrawingPoint[],
                              defaults: IDrawingDefaults): IDrawing => ({
    id: newDrawingId(),
    instrument,
    type,
    points,
    style: {...DEFAULT_STYLE[type]},
    text: type === 'text' ? '' : null,
    levels: type === 'fib' ? [...defaults.fibLevels] : type === 'gann' ? [...defaults.gann.levels] : null,
    options: type === 'gann'
        ? {timeLevels: defaults.gann.timeLevels, background: defaults.gann.background, angles: defaults.gann.angles}
        : null,
    locked: false,
    hidden: false,
    created: Math.floor(Date.now() / 1000),
});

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
