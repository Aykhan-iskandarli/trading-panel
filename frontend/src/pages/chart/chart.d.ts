import {IPanelDrawings} from './components/chart-panel/chart-panel';

export interface IPartner {
    instrument: string | null;
    name: string | null;
}

export interface ISeriesRange {
    tf: string | null;
    bars: number | null;
    first: number | null;
    last: number | null;
}

export interface IInstrument {
    id: string | null;
    label: string | null;
    kind: string | null;
    tvSymbol: string | null;
    isMain: boolean;
    partners: IPartner[];
    timeframes: string[];
    series: ISeriesRange[];
}

// A complete, drawable bar (models drop rows the backend sent incomplete).
export interface IBar {
    time: number;      // UTC epoch seconds, bar open
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    complete: boolean;
}

export interface IGetCandlesParams {
    instrument: string;
    tf: string;
    to?: number;
    limit: number;
}

export type IChartRole = 'main' | 'partner';

// live: ticks arriving; idle: stream up, market closed; offline: no stream (backend / OANDA)
export type ILiveState = 'connecting' | 'live' | 'idle' | 'offline';

export type IIndicatorModule = 'sd' | 'smt_fill' | 'ssmt' | 'smt_swing';

export interface IIndicatorObject {
    module: string | null;
    type: string | null;              // marker | box | line | label | candle
    timeStart: number | null;
    timeEnd: number | null;
    anchorTime: number | null;        // chart bar a marker is pinned to
    createdAt: number | null;
    removedAt: number | null;         // null = still shown at the last bar
    price: number | null;
    priceTop: number | null;
    priceBottom: number | null;
    side: 'bull' | 'bear' | null;
    text: string | null;
    tooltip: string | null;
    partners: string[];
    priceEnd: number | null;          // line: (timeStart, price) -> (timeEnd, priceEnd)
    dashed: boolean;
    // Drawn right of the last bar (SD's HTF overlay): bars after the last bar; a line ends at slotEnd.
    // type candle: price = open, priceTop = high, priceBottom = low, priceEnd = close.
    slot: number | null;
    slotEnd: number | null;
}

export interface IGetIndicatorsParams {
    instrument: string;
    tf: string;
    from: number;
    to: number;
    modules: IIndicatorModule[];
    partners: string[];               // enabled partners; empty = none
    sdTf: string;
    ssmtMode: string;
    settings: IBackendSettings;
}

// Bar replay. Times are real UTC epoch seconds.
export type IReplayStep = 'M1' | 'M5' | 'M15' | 'H1' | 'H4' | 'bar';   // 'bar' = one chart candle

export interface IReplay {
    anchor: number;      // history and frames are loaded from here (moves on a timeframe / step change)
    cursor: number;      // the replay clock: only data before it is shown
    playing: boolean;
    speed: number;       // steps per second
    step: IReplayStep;
}

// The chart's forming candle after one replay step.
export interface IReplayFrame extends IBar {
    t: number;           // replay clock after the step
}

export interface IGetReplayFramesParams {
    instrument: string;
    tf: string;
    step: string;        // a timeframe, never 'bar'
    start: number;
}

// What a chart panel needs to show the replay.
export interface IPanelReplay {
    anchor: number;
    cursor: number;
    step: string;        // resolved timeframe
}

export interface IIndicatorSettings {
    modules: IIndicatorModule[];
    partners: string[];
    sdTf: string;
    ssmtMode: string;
    settings: IBackendSettings;   // what the server computes with
    style: IIndicatorParams;      // how the result is drawn (colours, CE line, Q boxes, ...)
}

// Charts side by side: the main one, the partner, the second partner (third chart).
export type IPaneRole = 'main' | 'partner' | 'partner2' | 'partner3';

export interface IPane {
    key: string;
    instrumentId: string;
    title: string;
    role: IPaneRole;
    draw: IPanelDrawings;
}

// ZEN indicator inputs (TradingView "Settings"), kept per browser. Colours are '#RRGGBB';
// an empty HTF candle colour follows the chart's candle colours.
export interface IIndicatorParams {
    // SD — Core HTF overlay
    sdNumCandles: number;
    sdStartOffset: number;
    sdSpacing: number;
    sdCandleWidth: number;
    sdShowCur: boolean;
    sdTpLine: boolean;
    sdTpBars: number;
    sdExtra1On: boolean;
    sdExtra1Tf: string;
    sdExtra2On: boolean;
    sdExtra2Tf: string;
    sdBullCandle: string;
    sdBearCandle: string;
    sdBullDot: string;
    sdBearDot: string;
    sdTpColor: string;
    // SMT-Fill
    smtfTf: string;
    smtfNoFvgAsDiv: boolean;
    smtfHideSub15: boolean;
    smtfMaxGaps: number;
    smtfBoxExtBars: number;
    smtfLookbackDays: number;
    smtfShowTfTag: boolean;
    smtfTf2On: boolean;
    smtfTf2: string;
    smtfCeLine: boolean;
    smtfBullColor: string;
    smtfBearColor: string;
    smtfLabelColor: string;
    // SSMT
    ssmtSession: string;
    ssmtSymmetric: boolean;
    ssmtMaxMarks: number;
    ssmtQBoxes: boolean;
    ssmtBullColor: string;
    ssmtBearColor: string;
    // SMT (Swing)
    smtLen: number;
    smtMinDist: number;
    smtMaxDistL: number;
    smtMaxDistH: number;
    smtTolPct: number;
    smtSymmetric: boolean;
    smtBullColor: string;
    smtBearColor: string;
    // Core: "Kill Zones/SSMT/SMT-Fill son bar limiti" (SSMT here)
    heavyLookbackBars: number;
}

// The inputs the backend computes with, under its names (GET /api/indicators `settings`).
export type IBackendSettings = Record<string, string | number | boolean>;

// ---- paper trading ----

export interface IPaperBracket {
    tp: number | null;
    sl: number | null;
}

export interface IPaperOrderRequest extends IPaperBracket {
    instrument: string;
    side: 'buy' | 'sell';
    type: 'market' | 'limit' | 'stop';
    qty: number;
    price: number | null;
}

export interface IPaperOrderEdit extends IPaperBracket {
    price?: number | null;
    qty?: number | null;
    type?: 'limit' | 'stop';      // the order was dragged across the market
}

export interface IPaperReset {
    balance: number;
    commission: number;
}

// What the order ticket opens with (from the Buy / Sell buttons or a Long / Short drawing).
export interface IPaperTicket {
    instrument: string;
    side: 'buy' | 'sell';
    type?: 'market' | 'limit' | 'stop';
    price?: number | null;
    tp?: number | null;
    sl?: number | null;
    qty?: number | null;
    confirm?: boolean;            // a right-click order shown for confirmation
}
