import {ReactNode} from 'react';

export interface IProgressRing {
    value: number;
    size?: number;
    stroke?: number;
    children?: ReactNode;
}
