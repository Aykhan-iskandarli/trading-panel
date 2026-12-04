import {useCallback, useEffect, useRef} from 'react';
import {IChartApi, IRange, ISeriesApi, LogicalRange, MouseEventParams, Time, UTCTimestamp} from 'lightweight-charts';

export interface IChartSyncTarget {
    chart: IChartApi;
    series: ISeriesApi<'Candlestick'>;
    element: HTMLElement;
    // The bar at or before a chart time: where the crosshair should sit on this chart.
    barAt: (chartTime: number) => {time: number; close: number} | null;
    // A programmatic crosshair does not fire the follower's own crosshair event: tell it directly.
    setHover: (chartTime: number | null) => void;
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
        const handleTimeRange = (range: IRange<Time> | null) => {
            if (!range || !leading()) {
                return;
            }
            for (const other of others()) {
                try {
                    other.chart.timeScale().setVisibleRange(range);
                } catch {
                    // The other chart has no data yet; it catches up on the next move.
                }
            }
        };
        const handleLogicalRange = (_range: LogicalRange | null) => {
            // Bar-spacing changes (zoom) do not always change the time range: push it as well.
            handleTimeRange(target.chart.timeScale().getVisibleRange());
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
