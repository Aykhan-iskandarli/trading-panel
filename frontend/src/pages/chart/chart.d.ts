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
    type: string | null;              // marker | box | line | label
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
}
