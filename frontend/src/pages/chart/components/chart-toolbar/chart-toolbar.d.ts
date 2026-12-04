import {ITimeZone} from 'store/store';
import InstrumentModel from '../../models/instrument.model';

export interface IChartToolbar {
    mains: InstrumentModel[];
    instrument: InstrumentModel | null;
    timeframes: string[];
    timeframe: string;
    partner: string | null;
    timeZone: ITimeZone;
    syncCharts: boolean;
    onInstrumentChange: (id: string) => void;
    onTimeframeChange: (tf: string) => void;
    onPartnerChange: (id: string | null) => void;
    onTimeZoneChange: (tz: ITimeZone) => void;
    onSyncToggle: () => void;
    replayActive: boolean;             // replay running or its start being chosen
    onReplayToggle: () => void;
}
