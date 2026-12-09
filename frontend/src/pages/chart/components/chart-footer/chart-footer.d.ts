import {ITimeZone} from 'store/store';

export type IChartRange = '1d' | '5d' | '1m' | '3m' | '6m' | 'ytd' | '1y' | '5y' | 'all';

export interface IChartFooter {
    timeZone: ITimeZone;
    onTimeZoneChange: (tz: ITimeZone) => void;
    onRange: (range: IChartRange) => void;   // show this much history on every chart
    onGoTo: (chartTime: number) => void;     // 'Go to': this day (wall clock as UTC seconds) in the middle
}
