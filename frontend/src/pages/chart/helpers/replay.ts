import {useEffect, useRef, useState} from 'react';
import {ITimeZone} from 'store/store';
import {TF_SECONDS} from 'core/configs/chart.config';
import {zoneOffsetSeconds} from 'core/helpers/time-zone';
import ReplayPageModel from '../models/replay-page.model';
import {IBar, IReplayFrame, IReplayStep} from '../chart';

export const REPLAY_STEPS: IReplayStep[] = ['M1', 'M5', 'M15', 'H1', 'H4', 'bar'];
export const REPLAY_SPEEDS = [1, 3, 5, 10, 30, 60];   // steps per second
// Ask for the next page of frames when fewer than this many are left ahead of the clock.
export const PREFETCH_FRAMES = 400;

// The step as a timeframe; a step longer than the chart candle becomes one candle.
export const resolveStep = (step: IReplayStep, tf: string): string => {
    if (step === 'bar' || (TF_SECONDS[step] ?? 0) > (TF_SECONDS[tf] ?? 0)) {
        return tf;
    }
    return step;
};

export const stepAllowed = (step: IReplayStep, tf: string): boolean =>
    step === 'bar' || (TF_SECONDS[step] ?? Infinity) < (TF_SECONDS[tf] ?? 0);

export const flattenFrames = (pages: ReplayPageModel[] | undefined): IReplayFrame[] =>
    (pages ?? []).flatMap((p) => p.frames);

// Index of the first frame whose clock is after t (frames.length if none).
export const firstAfter = (frames: IReplayFrame[], t: number): number => {
    let lo = 0;
    let hi = frames.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (frames[mid].t <= t) {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }
    return lo;
};

export const frameToBar = ({time, open, high, low, close, volume, complete}: IReplayFrame): IBar =>
    ({time, open, high, low, close, volume, complete});

// Frames of one step range -> one bar per candle (the last state of each), ascending.
export const lastPerCandle = (frames: IReplayFrame[]): IBar[] => {
    const out: IBar[] = [];
    for (const f of frames) {
        const bar = frameToBar(f);
        if (out.length && out[out.length - 1].time === bar.time) {
            out[out.length - 1] = bar;
        } else {
            out.push(bar);
        }
    }
    return out;
};

// A wall-clock time of the chosen zone, given as if it were UTC -> the real UTC epoch.
export const wallToUtc = (wallAsUtc: number, timeZone: ITimeZone): number => {
    let t = wallAsUtc - zoneOffsetSeconds(wallAsUtc, timeZone);
    t = wallAsUtc - zoneOffsetSeconds(t, timeZone);
    return t;
};

// The latest value, but changed no more often than every `ms` while it keeps changing.
export const useThrottled = <T, >(value: T, ms: number, enabled: boolean): T => {
    const [shown, setShown] = useState(value);
    const lastRef = useRef(0);
    useEffect(() => {
        if (!enabled) {
            setShown(value);
            return undefined;
        }
        const wait = lastRef.current + ms - Date.now();
        if (wait <= 0) {
            lastRef.current = Date.now();
            setShown(value);
            return undefined;
        }
        const timer = window.setTimeout(() => {
            lastRef.current = Date.now();
            setShown(value);
        }, wait);
        return () => window.clearTimeout(timer);
    }, [value, ms, enabled]);
    return enabled ? shown : value;
};
