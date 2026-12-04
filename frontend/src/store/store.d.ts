import {ILang} from 'assets/lang/lang';
import {IChartAppearance} from 'pages/chart/helpers/drawings/drawings';

// Display only: every timestamp stays UTC in data and logic; this picks how it is shown.
export type ITimeZone = 'America/New_York' | 'Asia/Baku' | 'UTC';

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
    partnersOff: string[];             // partner instruments left out of the indicators
    magnet: boolean;                   // drawing points snap to open / high / low / close
    appearance: IChartAppearance;      // chart background, candle colours, grid, default Fibonacci levels
}
