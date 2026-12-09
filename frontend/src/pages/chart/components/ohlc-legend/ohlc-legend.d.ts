import {ReactNode} from 'react';
import {IBar} from '../../chart';

export interface IOhlcLegend {
    bar: IBar | null;
    previousClose: number | null;
    precision: number;
    head?: ReactNode;      // symbol · interval · source · status, before the values
    extra?: ReactNode;     // the indicator lines under the values
    actions?: ReactNode;   // TradingView's sell / buy buttons, between the values and the indicator lines
    notes?: string[];      // indicator tooltips on this bar (e.g. "4H SD — Copper")
    show?: {title: boolean; ohlc: boolean; change: boolean; volume: boolean; indicators: boolean};   // Settings › Status line
}
