export type IDrawingType =
    | 'trendline' | 'ray' | 'extended' | 'hline' | 'hray' | 'vline'
    | 'fib' | 'long' | 'short' | 'gann' | 'rect' | 'abc' | 'text';

// 'cursor' = select / move; anything else = the tool that the next clicks draw.
export type IDrawingTool = 'cursor' | IDrawingType;

export type ILineStyle = 'solid' | 'dashed' | 'dotted';

// Gann box display switches (TradingView's "Levels" / "Background" / "Angles" settings).
export interface IDrawingOptions {
    timeLevels?: boolean;      // vertical (time) levels
    background?: boolean;      // filled bands between levels
    angles?: boolean;          // corner-to-corner diagonals
}

export interface IGannDefaults {
    levels: number[];
    timeLevels: boolean;
    background: boolean;
    angles: boolean;
}

// What a new drawing starts with (from the chart settings).
export interface IDrawingDefaults {
    fibLevels: number[];
    gann: IGannDefaults;
}

export interface IDrawingPoint {
    time: number;      // real UTC epoch seconds (not the zone-shifted chart time)
    price: number;
}

export interface IDrawingStyle {
    color: string;
    width: number;     // px, 1..6
    line: ILineStyle;
    fill: string | null;
}

export interface IDrawing {
    id: string;
    instrument: string;
    type: IDrawingType;
    points: IDrawingPoint[];
    style: IDrawingStyle;
    text: string | null;
    levels: number[] | null;    // Fibonacci / Gann levels of this drawing
    options: IDrawingOptions | null;
    locked: boolean;
    hidden: boolean;
    created: number;
}

// One drawn piece in pane pixels; the renderer and the hit test use the same list.
export type IPrimitiveShape =
    | {kind: 'seg'; x1: number; y1: number; x2: number; y2: number; color: string; width: number; line: ILineStyle; hit?: boolean}
    | {kind: 'rect'; x: number; y: number; w: number; h: number; fill: string | null; stroke: string | null;
        width: number; line: ILineStyle; hit?: 'inside' | 'border'}
    | {kind: 'text'; x: number; y: number; text: string; color: string; align: CanvasTextAlign;
        baseline: CanvasTextBaseline; size: number; bg?: string; bold?: boolean; hit?: boolean; circle?: boolean};

export interface IHandle {
    x: number;
    y: number;
}

export interface ILayout {
    shapes: IPrimitiveShape[];
    handles: IHandle[];
}

export interface IHit {
    id: string;
    handle: number | null;     // index of the handle under the pointer, null = the body
}

export interface IChartAppearance {
    background: string;        // 'default' = the app's glass panel
    grid: boolean;
    upColor: string;
    downColor: string;
    fibLevels: number[];
    gann: IGannDefaults;
}
