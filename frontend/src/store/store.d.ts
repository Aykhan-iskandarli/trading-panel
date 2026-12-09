import {ILang} from 'assets/lang/lang';
import {IChartAppearance} from 'pages/chart/helpers/drawings/drawings';
import {IIndicatorParams} from 'pages/chart/chart';

// Display only: every timestamp stays UTC in data and logic; this picks how it is shown.
export type ITimeZone = 'America/New_York' | 'Asia/Baku' | 'UTC';
export type IScaleMode = 'normal' | 'log' | 'percent';
// TradingView's chart types (top bar).
export type IChartType = 'bars' | 'candles' | 'hollow' | 'line' | 'area' | 'baseline' | 'heikin';

export type IIndicatorModuleKey = 'sd' | 'smt_fill' | 'ssmt' | 'smt_swing';

export interface IState {
    lang: ILang;
    timeZone: ITimeZone;
    instrument: string;
    timeframe: string;
    partner: string | null;            // partner chart; null = single chart
    syncCharts: boolean;
    modules: IIndicatorModuleKey[];    // indicator modules switched on
    sdTf: string;                      // SD HTF ('chart' = the chart's own timeframe)
    ssmtMode: string;                  // SSMT cycle: '90m' | 'daily'
    magnet: boolean;                   // drawing points snap to open / high / low / close
    appearance: IChartAppearance;      // chart background, candle colours, grid, default Fibonacci levels
    partner2: string | null;           // third chart (second partner); null = none
    partner3: string | null;           // fourth chart; null = none
    splitSizes: number[];              // width shares of the side-by-side charts (sum 1); [] = equal
    indicatorParams: IIndicatorParams; // indicator inputs (the TradingView settings dialog), defaults filled in
    indicatorOverrides: Partial<IIndicatorParams>;   // only what the user changed: saved, so a new default reaches everyone
    indicatorBase: IIndicatorBase;     // defaults of the ZEN version published in Jarvis (not persisted)
    favorites: string[];               // starred instruments of the symbol list
    fullscreen: boolean;               // chart full-screen mode (not persisted): only the charts on screen
    technicals: ITechnical[];          // built-in indicators added from the Indicators window (every chart)
    indicatorFavorites: string[];      // starred indicators of that window ('zen' or a built-in id)
    tfFavorites: string[];             // starred intervals: the ones the toolbar row shows (TradingView)
    scaleMode: IScaleMode;
    chartType: IChartType;
    watchlistOpen: boolean;            // TradingView's right-hand Watchlist panel             // price axis: normal, logarithmic or percent (TradingView's % / log buttons)
    zenOnChart: boolean;               // false: ZEN removed from the chart (added back from the Indicators window)
}

// One built-in indicator on the charts: its definition id, inputs and plot styles.
export interface ITechnical {
    id: string;
    type: string;
    inputs: Record<string, number | string>;
    styles: Record<string, {color: string; visible: boolean}>;
    hidden: boolean;
}

// The defaults the user's changes are kept against: Pine inputs of the active Jarvis version.
export interface IIndicatorBase {
    params: IIndicatorParams;
    sdTf: string;
    ssmtMode: string;
}
