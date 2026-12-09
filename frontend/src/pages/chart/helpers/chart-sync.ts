import {useCallback, useEffect, useRef} from 'react';
import {IChartApi, ISeriesApi, LogicalRange, MouseEventParams, UTCTimestamp} from 'lightweight-charts';

export interface IChartSyncTarget {
    chart: IChartApi;
    series: ISeriesApi<'Candlestick'>;
    element: HTMLElement;
    // The bar at or before a chart time: where the crosshair should sit on this chart.
    barAt: (chartTime: number) => {time: number; close: number} | null;
    // A programmatic crosshair does not fire the follower's own crosshair event: tell it directly.
    setHover: (chartTime: number | null) => void;
    // Index of the bar at or before a chart time (-1: before the first bar), and the time of a bar.
    indexAt: (chartTime: number) => number;
    timeAt: (index: number) => number | null;
    lastIndex: () => number;
}

export type IRegisterSync = (key: string, target: IChartSyncTarget) => () => void;

/**
 * Keeps several charts on the same time window and crosshair.
 *
 * Only the chart under the pointer broadcasts; the others follow. That avoids feedback loops,
 * and syncing by time (not by bar index) keeps charts aligned even though each one has loaded
 * a different number of bars.
 */
export const useChartSync = (enabled: boolean): IRegisterSync => {
    const targets = useRef(new Map<string, IChartSyncTarget>());
    const activeKey = useRef<string | null>(null);
    const enabledRef = useRef(enabled);

    useEffect(() => {
        enabledRef.current = enabled;
        if (!enabled) {
            targets.current.forEach((t) => {
                t.chart.clearCrosshairPosition();
                t.setHover(null);
            });
        }
    }, [enabled]);

    return useCallback<IRegisterSync>((key, target) => {
        targets.current.set(key, target);

        const others = () => [...targets.current.entries()].filter(([k]) => k !== key).map(([, t]) => t);
        const leading = () => enabledRef.current && activeKey.current === key;

        const handleEnter = () => {
            activeKey.current = key;
        };
        // Follow by bars, not by a time range: the leader's right edge (its bar plus any empty space
        // after the last bar) and its bar count go over as they are. A time range cannot carry the empty
        // space, so the follower used to stretch its last bars over the whole width.
        const handleLogicalRange = (range: LogicalRange | null) => {
            if (!range || !leading()) {
                return;
            }
            const last = target.lastIndex();
            if (last < 0 || range.to < 0) {
                return;
            }
            const anchor = Math.min(last, Math.floor(range.to));
            const anchorTime = target.timeAt(anchor);
            if (anchorTime === null) {
                return;
            }
            const beyond = range.to - anchor;          // bars (or empty slots) right of the anchor bar
            const span = range.to - range.from;
            for (const other of others()) {
                const index = other.indexAt(anchorTime);
                if (index < 0) {
                    continue;   // the other chart has no bar that early yet; it catches up on the next move
                }
                try {
                    other.chart.timeScale().setVisibleLogicalRange({from: index + beyond - span, to: index + beyond});
                } catch {
                    // The other chart has no data yet.
                }
            }
        };
        const handleCrosshair = (param: MouseEventParams) => {
            if (!leading()) {
                return;
            }
            const time = param.time as number | undefined;
            for (const other of others()) {
                const bar = time === undefined ? null : other.barAt(time);
                if (bar) {
                    other.chart.setCrosshairPosition(bar.close, bar.time as UTCTimestamp, other.series);
                } else {
                    other.chart.clearCrosshairPosition();
                }
                other.setHover(bar ? bar.time : null);
            }
        };

        target.element.addEventListener('pointerenter', handleEnter);
        target.element.addEventListener('pointerdown', handleEnter);
        target.chart.timeScale().subscribeVisibleLogicalRangeChange(handleLogicalRange);
        target.chart.subscribeCrosshairMove(handleCrosshair);

        return () => {
            target.element.removeEventListener('pointerenter', handleEnter);
            target.element.removeEventListener('pointerdown', handleEnter);
            target.chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleLogicalRange);
            target.chart.unsubscribeCrosshairMove(handleCrosshair);
            targets.current.delete(key);
            if (activeKey.current === key) {
                activeKey.current = null;
            }
        };
    }, []);
};
