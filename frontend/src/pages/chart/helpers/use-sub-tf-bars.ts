import {useEffect, useMemo} from 'react';
import {TF_SECONDS} from 'core/configs/chart.config';
import {useGetReplayFrames} from '../actions/chart.query';
import {IBar, IPanelReplay} from '../chart';
import {firstAfter, flattenFrames, frameToBar, lastPerCandle, PREFETCH_FRAMES} from './replay';

/**
 * Replay: the candles of an HTF group below the chart's timeframe (a 15m group on a 1H chart),
 * up to the replay clock, from the same frames the chart itself plays. The chart's bars are too
 * coarse to build them; null tf = not needed.
 */
export const useSubTfBars = (instrument: string, tf: string | null, replay: IPanelReplay | null): IBar[] => {
    const stepSec = TF_SECONDS[replay?.step ?? ''] ?? Infinity;
    const tfSec = TF_SECONDS[tf ?? ''] ?? 0;
    const step = tf && stepSec < tfSec ? (replay?.step ?? tf) : (tf ?? '');
    const {data, fetchNextPage, hasNextPage, isFetchingNextPage} =
        useGetReplayFrames(replay && tf ? instrument : null, tf ?? '', step, replay?.anchor ?? null);
    const frames = useMemo(() => flattenFrames(data?.pages), [data]);
    const cursor = replay?.cursor ?? null;
    const shown = cursor === null ? 0 : firstAfter(frames, cursor);

    useEffect(() => {
        if (hasNextPage && !isFetchingNextPage && frames.length - shown < PREFETCH_FRAMES) {
            fetchNextPage();
        }
    }, [hasNextPage, isFetchingNextPage, frames.length, shown, fetchNextPage]);

    const base = data?.pages[0]?.base ?? null;
    return useMemo(() => {
        if (!tf || cursor === null) {
            return [];
        }
        const bars = lastPerCandle(frames.slice(0, shown));
        return base && (!bars.length || bars[0].time > base.time) ? [frameToBar(base), ...bars] : bars;
    }, [tf, cursor, frames, shown, base]);
};
