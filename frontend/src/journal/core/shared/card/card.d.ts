import {ReactNode} from 'react';

export interface ICard {
    title?: ReactNode;
    icon?: ReactNode;
    extra?: ReactNode;
    children: ReactNode;
    className?: string;
    noPadding?: boolean;
    delay?: number;
}
