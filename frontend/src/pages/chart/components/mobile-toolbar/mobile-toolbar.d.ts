import InstrumentModel from '../../models/instrument.model';
import IndicatorSourceModel from '../../models/indicator-source.model';

export interface IMobileToolbar {
    instrument: InstrumentModel | null;
    timeframes: string[];
    timeframe: string;
    onSymbolSearch: () => void;          // opens the symbol list
    onTimeframeChange: (tf: string) => void;
    onIndicatorSettings: () => void;
    zen: IndicatorSourceModel | null;    // the ZEN version taken over from Jarvis (null = not loaded)
    zenRefreshing: boolean;
    onZenRefresh: () => void;
    split: string | null;                // the chart under the main one (a partner id); null = one chart
    onSplitChange: (id: string | null) => void;
    splitName: string | null;          // the 2nd chart's name (a partner or any symbol picked)
    onSplitPick: () => void;           // the symbol search for the 2nd chart
}
