import {KeyboardEvent} from 'react';

export interface IQtyInput {
    value: string;
    lotSize: number;                        // picks the preset sizes (contracts or lots)
    onChange: (value: string) => void;      // typed or picked
    onPick?: (value: string) => void;       // a preset clicked (the chart label saves at once)
    onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
    onBlur?: () => void;
    suffix?: string;
    size?: 'small' | 'middle';
    autoFocus?: boolean;
    openList?: boolean;                     // the size list open at first (default: with autoFocus)
    className?: string;
    ariaLabel: string;
}
