import {ITimeZone} from 'store/store';
import {IBar} from '../../chart';

export interface IOhlcLegend {
    bar: IBar | null;
    previousClose: number | null;
    precision: number;
    timeZone: ITimeZone;
    notes?: string[];      // indicator tooltips on this bar (e.g. "4H SD — Copper")
}
