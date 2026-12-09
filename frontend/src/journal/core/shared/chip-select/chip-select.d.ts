import {ReactNode} from 'react';

export interface IChipOption<T extends string> {
    value: T;
    label: ReactNode;
    tone?: 'profit' | 'loss' | 'neutral';
}

export interface IChipSelect<T extends string> {
    options: IChipOption<T>[];
    value?: T | null;
    onChange?: (value: T | null) => void;
    ariaLabel?: string;
    fill?: boolean;
}

export interface IChipSequence {
    options: string[];
    value?: string[];
    onChange?: (value: string[]) => void;
    ariaLabel?: string;
}
