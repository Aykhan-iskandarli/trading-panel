import InstrumentModel from '../../models/instrument.model';

export interface IChartToolbar {
    instrument: InstrumentModel | null;
    timeframes: string[];
    timeframe: string;
    partner: string | null;
    partner2: string | null;           // third chart; null = none
    partner3: string | null;           // fourth chart; null = none
    syncCharts: boolean;
    onSymbolSearch: () => void;        // opens the symbol list
    onTimeframeChange: (tf: string) => void;
    onPartnerChange: (id: string | null) => void;
    onPartner2Change: (id: string | null) => void;
    onPartner3Change: (id: string | null) => void;
    onChartCount: (count: number) => void;   // layout: 1-4 charts side by side
    partnerName: string | null;          // the 2nd / 3rd chart's names (a partner or any symbol typed in)
    partner2Name: string | null;
    partner3Name: string | null;
    onPartnerPick: () => void;           // "Other symbol...": the symbol search for the 2nd chart
    onPartner2Pick: () => void;
    onPartner3Pick: () => void;
    onSyncToggle: () => void;
    replayActive: boolean;             // replay running or its start being chosen
    onReplayToggle: () => void;
    replayEnabled: boolean;            // false: an admin has not opened the replay for members
    fullscreen: boolean;
    onFullscreenToggle: () => void;
    onIndicatorSettings: () => void;
    onSnapshot: (action: 'download' | 'copy' | 'open' | 'region') => void;   // camera: picture of the charts / a part
    onUndo: () => void;                // the last drawing change back (Ctrl+Z)
    onChartSettings: () => void;       // the gear: chart settings
    onTour: () => void;                // the "?" button: the first-visit tour again
    floating?: boolean;                // full screen: a compact bar over the charts (no labels / time zone)
}
