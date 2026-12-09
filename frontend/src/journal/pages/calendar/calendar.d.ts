import {IDayResult} from 'journal/core/helpers/helpers';

export interface ICalendarMonth {
    year: number;
    month: number; // 0..11
}

export interface ICalendarCell {
    key: string;
    day: number;
    inMonth: boolean;
    isToday: boolean;
    result: IDayResult | null;
}

export interface ICalendarWalk {
    key: string;
    stops: {x: number; y: number}[];
}

export interface ICalendarWeek {
    cells: ICalendarCell[];
    pnl: number;
    count: number;
}
