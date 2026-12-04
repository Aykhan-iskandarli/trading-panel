import {ReactNode} from 'react';

export interface IGlassCard {
    title: string;
    icon?: ReactNode;
    extra?: ReactNode;
    children: ReactNode;
    className?: string;
    delay?: number;        // entrance stagger, seconds
}
