import {ReactNode} from 'react';

export interface IStatCard {
    icon: ReactNode;
    label: string;
    value: ReactNode;
    meta?: ReactNode;
    accent?: 'primary' | 'secondary' | 'rose' | 'amber' | 'profit' | 'loss';
    loading?: boolean;
    extra?: ReactNode;
    delay?: number;
}
