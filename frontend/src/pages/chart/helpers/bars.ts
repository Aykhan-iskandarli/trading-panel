import CandlesPageModel from '../models/candles-page.model';
import {IBar} from '../chart';

// Infinite-query pages (newest first) -> one ascending list. Pages never overlap (`to` is exclusive).
export const mergePages = (pages: CandlesPageModel[]): IBar[] => {
    const out: IBar[] = [];
    for (let i = pages.length - 1; i >= 0; i -= 1) {
        out.push(...pages[i].bars);
    }
    return out;
};

// Index of the last element <= value in an ascending array, or -1.
export const indexAtOrBefore = (sorted: number[], value: number): number => {
    let lo = 0;
    let hi = sorted.length - 1;
    let found = -1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (sorted[mid] <= value) {
            found = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return found;
};

export const parseSource = (source: string | null): {native: boolean; tf: string} | null => {
    if (!source) {
        return null;
    }
    const [kind, tf] = source.split(':');
    return {native: kind === 'oanda', tf: tf ?? ''};
};

// Two ascending bar lists into one; on the same time the `newer` bar wins (live over stored).
export const mergeBars = (older: IBar[], newer: IBar[]): IBar[] => {
    if (!newer.length) {
        return older;
    }
    const out: IBar[] = [];
    let i = 0;
    let j = 0;
    while (i < older.length || j < newer.length) {
        if (j >= newer.length || (i < older.length && older[i].time < newer[j].time)) {
            out.push(older[i]);
            i += 1;
        } else {
            if (i < older.length && older[i].time === newer[j].time) {
                i += 1;
            }
            out.push(newer[j]);
            j += 1;
        }
    }
    return out;
};
