export type IDrawingType =
    | 'trendline' | 'ray' | 'infoline' | 'extended' | 'trendangle' | 'hline' | 'hray' | 'vline' | 'crossline' | 'channel'
    | 'fib' | 'fibext' | 'long' | 'short' | 'gann'
    | 'pricerange' | 'daterange' | 'datepricerange'
    | 'rect' | 'circle' | 'triangle' | 'arrow'
    | 'abc' | 'xabcd' | 'abcd' | 'trianglepattern' | 'headshoulders' | 'elliott'
    | 'brush' | 'highlighter' | 'emoji'
    | 'text' | 'callout' | 'pricelabel' | 'arrowup' | 'arrowdown'
    | 'flattop' | 'disjoint' | 'pitchfork' | 'schiff' | 'modschiff' | 'insidepitchfork'
    | 'fibchannel' | 'fibtimezone' | 'fibfan' | 'fibtime' | 'fibcircles' | 'fibspiral' | 'fibarcs' | 'fibwedge' | 'pitchfan'
    | 'gannsquarefixed' | 'gannsquare' | 'gannfan'
    | 'cypher' | 'threedrives' | 'elliotttriangle' | 'elliottdouble' | 'elliotttriple'
    | 'cycliclines' | 'timecycles' | 'sineline'
    | 'forecast' | 'sector'
    | 'arrowmarker' | 'rotatedrect' | 'ellipse' | 'arc' | 'curve' | 'doublecurve'
    | 'note' | 'pricenote' | 'pin' | 'comment' | 'signpost' | 'flagmark';

// 'cursor' = select / move; anything else = the tool that the next clicks draw.
// 'eraser' removes the drawing clicked; 'measure' and 'zoom' are TradingView's ruler and zoom-in (nothing saved).
export type IDrawingTool = 'cursor' | 'eraser' | 'measure' | 'zoom' | IDrawingType;

// TradingView's cursor kinds: cross (crosshair lines), dot, arrow (no crosshair lines).
export type ICursorMode = 'cross' | 'dot' | 'arrow';

export type ILineStyle = 'solid' | 'dashed' | 'dotted';

// Per-drawing settings (TradingView's Style / Inputs / Text / Visibility tabs). All optional:
// a missing key means the tool's default, so older drawings keep looking the same.
export interface IDrawingOptions {
    // Gann box
    timeLevels?: boolean;      // vertical (time) levels
    background?: boolean;      // filled bands between levels (Gann, Fibonacci)
    angles?: boolean;          // corner-to-corner diagonals
    // lines, rectangle, Fibonacci
    extendLeft?: boolean;
    extendRight?: boolean;
    stats?: boolean;           // trend line: price change, % and bars next to the second point
    priceLabel?: boolean;      // horizontal line / ray: label on the price scale (default on)
    // Fibonacci
    reverse?: boolean;         // swap 0 and 1
    showPrices?: boolean;      // "0.618 (3712.5)" vs "0.618"
    showLevels?: boolean;
    labelsRight?: boolean;     // labels on the right end instead of the left
    trendLine?: boolean;       // the dashed line between the two points
    bgOpacity?: number;        // 0..1 for the bands
    // text of any drawing
    textColor?: string;
    fontSize?: number;
    bold?: boolean;
    italic?: boolean;
    textBg?: string;           // text tool: background colour ('' = none)
    // long / short position (TradingView's "Inputs" tab)
    account?: number;          // account size
    risk?: number;             // % of the account, or cash when riskInCash
    riskInCash?: boolean;
    lotSize?: number;          // money per 1.0 price move of one unit (contract size)
    compact?: boolean;         // short stats labels
    profitColor?: string;
    stopColor?: string;
    // visibility per timeframe group (default all on)
    visMinutes?: boolean;
    visHours?: boolean;
    visDays?: boolean;
    visWeeks?: boolean;
}

export type IVisibilityKey = 'visMinutes' | 'visHours' | 'visDays' | 'visWeeks';

// One Fibonacci / Gann level with its own colour and on / off switch.
export interface ILevelStyle {
    value: number;
    color: string;
    visible: boolean;
}

export interface IPositionSettings {
    account: number;
    risk: number;
    riskInCash: boolean;
    lotSize: number;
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
    levelStyles?: ILevelStyle[] | null;   // the same levels with colours / switches (Settings), wins over levels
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
    | {kind: 'circle'; cx: number; cy: number; r: number; fill: string | null; stroke: string | null;
        width: number; line: ILineStyle; hit?: boolean}
    | {kind: 'poly'; points: {x: number; y: number}[]; fill: string | null; stroke: string | null;
        width: number; line: ILineStyle; hit?: boolean}
    | {kind: 'text'; x: number; y: number; text: string; color: string; align: CanvasTextAlign;
        baseline: CanvasTextBaseline; size: number; bg?: string; bold?: boolean; italic?: boolean; hit?: boolean; circle?: boolean;
        border?: string; selectedOnly?: boolean};   // selectedOnly: drawn (and clickable) only while the drawing is selected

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
    gridChosen?: boolean;      // the user switched the grid themselves (else the default, off, applies)
    upColor: string;           // candle body
    downColor: string;
    borderUpColor: string;     // TradingView's Borders row
    borderDownColor: string;
    wickUpColor: string;       // TradingView's Wick row
    wickDownColor: string;
    showBody: boolean;
    showBorders: boolean;
    showWick: boolean;
    fibLevels: number[];
    gann: IGannDefaults;
    // TradingView's Settings window, section by section.
    precision: number | null;      // Symbol › Precision: decimals on the price axis and the legend (null = the symbol's own)
    legendTitle: boolean;          // Status line
    legendOhlc: boolean;
    legendChange: boolean;
    legendVolume: boolean;
    legendIndicators: boolean;
    lastPriceLabel: boolean;       // Scales and lines
    lastPriceLine: boolean;
    countdown: boolean;
    bgType: 'solid' | 'gradient';  // Canvas
    background2: string;           // gradient's lower colour
    vertGrid: boolean;
    horzGrid: boolean;
    vertGridColor: string;
    horzGridColor: string;
    crosshairColor: string;
    crosshairStyle: number;        // lightweight-charts LineStyle: 0 solid, 1 dotted, 2 dashed, 3 large dashed
    watermark: boolean;
    buySellButtons: boolean;       // Trading: SELL / BUY under the legend
    positionsOrders: boolean;      // Trading: positions and orders on the chart
    symbolLabel: boolean;          // Scales and lines: the symbol's name on its price label
    weekdayLabels: boolean;        // Scales and lines: day of week on the crosshair's date
    hour12: boolean;               // Scales and lines: 12-hour clock (AM / PM)
    navButtons: 'hover' | 'always' | 'hidden';   // Canvas: the zoom / scroll buttons under the chart
    marginTop: number;             // Canvas: space above the highest price, % of the pane
    marginBottom: number;          // Canvas: space below the lowest price, %
    scaleTextColor: string;
    scaleFontSize: number;
    scaleLineColor: string;
}
