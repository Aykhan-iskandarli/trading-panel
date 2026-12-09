import {ITechnical} from 'store/store';

export interface ITechnicalSettings {
    technical: ITechnical | null;          // the built-in indicator being edited (null = closed)
    onChange: (technical: ITechnical) => void;   // every change is on the chart at once
    onClose: () => void;
    symbols: {value: string; label: string}[];   // instruments a "Symbol" input can pick
}
