import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useGetReplayFrames} from '../actions/chart.query';
import {IPanelReplay, IReplay, IReplayStep} from '../chart';
import {firstAfter, flattenFrames, PREFETCH_FRAMES, resolveStep, stepAllowed} from './replay';

export interface IReplayApi {
    replay: IReplay | null;
    panel: IPanelReplay | null;     // what the chart panels draw
    picking: boolean;               // waiting for a click on the chart (or a date)
    ended: boolean;                 // no more data after the clock
    loading: boolean;
    startPicking: () => void;
    cancelPicking: () => void;
    start: (t: number) => void;
    exit: () => void;
    step: () => void;
    togglePlay: () => void;
    setSpeed: (speed: number) => void;
    setStep: (step: IReplayStep) => void;
}

/**
 * Bar replay of the chart page. The clock moves over the main instrument's frames; each chart
 * shows its own frames up to the clock (the partner too, so both stay on the same moment).
 */
export const useReplay = (instrument: string | null, tf: string): IReplayApi => {
    const [replay, setReplay] = useState<IReplay | null>(null);
    const [picking, setPicking] = useState(false);
    const lastChoice = useRef<{speed: number; step: IReplayStep}>({speed: 3, step: 'M1'});

    const stepTf = replay ? resolveStep(replay.step, tf) : tf;
    const {data, fetchNextPage, hasNextPage, isFetching, isFetchingNextPage} =
        useGetReplayFrames(replay ? instrument : null, tf, stepTf, replay?.anchor ?? null);
    const frames = useMemo(() => flattenFrames(data?.pages), [data]);

    // Another instrument or timeframe: load again from the clock (the candles there differ).
    useEffect(() => {
        setReplay((r) => (r && r.anchor !== r.cursor ? {...r, anchor: r.cursor} : r));
    }, [instrument, tf]);

    // A step that no longer fits a smaller timeframe becomes "one candle".
    useEffect(() => {
        setReplay((r) => (r && !stepAllowed(r.step, tf) ? {...r, step: 'bar', anchor: r.cursor} : r));
    }, [tf]);

    const index = replay ? firstAfter(frames, replay.cursor) : 0;
    const ended = !!replay && !!data && !hasNextPage && index >= frames.length;

    const stateRef = useRef({frames, index, hasNextPage, isFetchingNextPage, fetchNextPage});
    stateRef.current = {frames, index, hasNextPage, isFetchingNextPage, fetchNextPage};

    useEffect(() => {
        if (replay && hasNextPage && !isFetchingNextPage && frames.length - index < PREFETCH_FRAMES) {
            fetchNextPage();
        }
    }, [replay, hasNextPage, isFetchingNextPage, frames.length, index, fetchNextPage]);

    const step = useCallback(() => {
        const s = stateRef.current;
        const next = s.frames[s.index];
        if (next) {
            setReplay((r) => (r && next.t > r.cursor ? {...r, cursor: next.t} : r));
        } else if (!s.hasNextPage) {
            setReplay((r) => (r ? {...r, playing: false} : r));
        }
    }, []);

    useEffect(() => {
        if (!replay?.playing) {
            return undefined;
        }
        const timer = window.setInterval(step, 1000 / replay.speed);
        return () => window.clearInterval(timer);
    }, [replay?.playing, replay?.speed, step]);

    useEffect(() => {
        if (ended) {
            setReplay((r) => (r?.playing ? {...r, playing: false} : r));
        }
    }, [ended]);

    const start = useCallback((t: number) => {
        const {speed, step: s} = lastChoice.current;
        setReplay({anchor: t, cursor: t, playing: false, speed, step: s});
        setPicking(false);
    }, []);

    const exit = useCallback(() => {
        setReplay(null);
        setPicking(false);
    }, []);

    const togglePlay = useCallback(() => setReplay((r) => (r ? {...r, playing: !r.playing} : r)), []);

    const setSpeed = useCallback((speed: number) => {
        lastChoice.current.speed = speed;
        setReplay((r) => (r ? {...r, speed} : r));
    }, []);

    const setStep = useCallback((s: IReplayStep) => {
        lastChoice.current.step = s;
        setReplay((r) => (r ? {...r, step: s, anchor: r.cursor} : r));
    }, []);

    const panel = useMemo<IPanelReplay | null>(
        () => (replay ? {anchor: replay.anchor, cursor: replay.cursor, step: stepTf} : null),
        [replay, stepTf],
    );

    return {
        replay,
        panel,
        picking,
        ended,
        loading: !!replay && isFetching && index >= frames.length,
        startPicking: useCallback(() => setPicking(true), []),
        cancelPicking: useCallback(() => setPicking(false), []),
        start,
        exit,
        step,
        togglePlay,
        setSpeed,
        setStep,
    };
};
