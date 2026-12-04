import {ReactNode} from 'react';

export interface IPillOption {
    value: string;
    label: ReactNode;
    disabled?: boolean;
    tooltip?: string;
}

export interface IPillGroup {
    options: IPillOption[];
    value: string | null;
    onChange: (value: string) => void;
    layoutId: string;        // unique per group: the selection highlight slides inside it
    ariaLabel: string;
    mono?: boolean;          // monospace labels (timeframes, tickers)
}
