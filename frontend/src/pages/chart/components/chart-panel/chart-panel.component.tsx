import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import {
    CandlestickData,
    CandlestickSeries,
    createChart,
    createSeriesMarkers,
    IChartApi,
    ISeriesApi,
    ISeriesMarkersPluginApi,
    LogicalRange,
    MouseEventParams,
    SeriesMarker,
    Time,
    UTCTimestamp,
} from 'lightweight-charts';
import {useStore} from 'store/store.config';
import {
    candleOptions,
    chartOptions,
    INITIAL_VISIBLE_BARS,
    LOAD_MORE_THRESHOLD,
    TF_SECONDS,
} from 'core/configs/chart.config';
import {formatTime, LOCALE_BY_LANG, toChartTime} from 'core/helpers/time-zone';
import {detectPrecision, formatPercent, formatPrice} from 'core/helpers/price-format';
import LoaderComponent from 'core/shared/loader/loader.component';
import useLocalization from 'assets/lang';
import colors from 'assets/styles/abstracts/color';
import {useGetCandleHistory, useGetIndicators} from '../../actions/chart.query';
import {indexAtOrBefore, mergePages, parseSource} from '../../helpers/bars';
import {BoxesPrimitive, IOverlayBox} from '../../helpers/boxes-primitive';
import {IBar, IGetIndicatorsParams} from '../../chart';
import OhlcLegendComponent from '../ohlc-legend/ohlc-legend.component';
import PanelStateComponent from '../panel-state/panel-state.component';
import {useChartPanelStyles} from './chart-panel.style';
import {IChartPanel} from './chart-panel';

interface IShown {
    key: string;
    first: number | null;   // chart time of the first bar on screen data
    length: number;
}

function ChartPanelComponent({instrumentId, title, role, tf, timeZone, registerSync, indicators}: IChartPanel) {

    const translate = useLocalization();
    const classes = useChartPanelStyles();
    const lang = useStore('lang');

    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
    const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
    const boxesRef = useRef<BoxesPrimitive | null>(null);
    const shownRef = useRef<IShown>({key: '', first: null, length: 0});
    // Parallel arrays of what the chart holds: chart (display) times and the real bars.
    const chartTimesRef = useRef<number[]>([]);
    const shownBarsRef = useRef<IBar[]>([]);
    const loadMoreRef = useRef<() => void>(() => undefined);
    const [hoverIndex, setHoverIndex] = useState<number | null>(null);
    // Same bars as shownBarsRef, as state so the legend re-renders when they change.
    const [shownBars, setShownBars] = useState<IBar[]>([]);
    // Which instrument|tf shownBars belong to: right after a switch they are still the old ones.
    const [shownFor, setShownFor] = useState('');

    const {data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage} =
        useGetCandleHistory(instrumentId, tf);

    const bars = useMemo(() => mergePages(data?.pages ?? []), [data]);
    const firstPage = data?.pages[0];
    const source = parseSource(firstPage?.source ?? null);
    const precision = useMemo(() => detectPrecision(bars.map((b) => b.close)), [bars]);

    useEffect(() => {
        loadMoreRef.current = () => {
            if (hasNextPage && !isFetchingNextPage) {
                fetchNextPage();
            }
        };
    }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

    // Create the chart once; it sizes itself to the container (autoSize).
    useEffect(() => {
        const element = containerRef.current;
        if (!element) {
            return undefined;
        }
        const chart = createChart(element, chartOptions);
        const series = chart.addSeries(CandlestickSeries, candleOptions);
        chartRef.current = chart;
        seriesRef.current = series;
        markersRef.current = createSeriesMarkers(series, []);
        const boxes = new BoxesPrimitive();
        series.attachPrimitive(boxes);
        boxesRef.current = boxes;

        const handleRange = (range: LogicalRange | null) => {
            if (range && range.from < LOAD_MORE_THRESHOLD) {
                loadMoreRef.current();
            }
        };
        const handleMove = (param: MouseEventParams) => {
            const time = param.time as number | undefined;
            setHoverIndex(time === undefined ? null : indexAtOrBefore(chartTimesRef.current, time));
        };
        chart.timeScale().subscribeVisibleLogicalRangeChange(handleRange);
        chart.subscribeCrosshairMove(handleMove);

        return () => {
            chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleRange);
            chart.unsubscribeCrosshairMove(handleMove);
            chart.remove();
            chartRef.current = null;
            seriesRef.current = null;
            markersRef.current = null;
            boxesRef.current = null;
        };
    }, []);

    const barAt = useCallback(
        (chartTime: number) => {
            const index = indexAtOrBefore(chartTimesRef.current, chartTime);
            return index < 0 ? null : {time: chartTimesRef.current[index], close: shownBarsRef.current[index].close};
        },
        [],
    );

    const setHover = useCallback(
        (chartTime: number | null) => {
            setHoverIndex(chartTime === null ? null : indexAtOrBefore(chartTimesRef.current, chartTime));
        },
        [],
    );

    useEffect(() => {
        const chart = chartRef.current;
        const series = seriesRef.current;
        const element = containerRef.current;
        if (!chart || !series || !element) {
            return undefined;
        }
        return registerSync(`${role}:${instrumentId}`, {chart, series, element, barAt, setHover});
    }, [registerSync, role, instrumentId, barAt, setHover]);

    // Axis and crosshair labels: the bars are already shifted into the chosen zone, so format as UTC.
    useEffect(() => {
        const locale = LOCALE_BY_LANG[lang] ?? 'en-GB';
        chartRef.current?.applyOptions({
            localization: {
                locale,
                timeFormatter: (time: Time) => formatTime(time as number, 'UTC', lang),
            },
        });
    }, [lang]);

    // Push bars to the chart. When older bars were prepended, keep the view where it was.
    useEffect(() => {
        const chart = chartRef.current;
        const series = seriesRef.current;
        if (!chart || !series) {
            return;
        }
        const key = `${instrumentId}|${tf}|${timeZone}`;
        const points: CandlestickData<UTCTimestamp>[] = [];
        const kept: IBar[] = [];
        for (const bar of bars) {
            const time = toChartTime(bar.time, timeZone);
            if (points.length && time <= points[points.length - 1].time) {
                continue;   // a wall-clock hour repeated by a DST change: the chart needs strictly rising times
            }
            points.push({time, open: bar.open, high: bar.high, low: bar.low, close: bar.close});
            kept.push(bar);
        }

        const timeScale = chart.timeScale();
        const before = shownRef.current;
        const range = timeScale.getVisibleLogicalRange();

        series.applyOptions({priceFormat: {type: 'price', precision, minMove: 1 / 10 ** precision}});
        series.setData(points);
        chartTimesRef.current = points.map((p) => p.time);
        shownBarsRef.current = kept;

        if (points.length && (before.key !== key || before.length === 0)) {
            timeScale.setVisibleLogicalRange({from: points.length - INITIAL_VISIBLE_BARS, to: points.length + 4});
        } else if (range && before.first !== null && points.length && points[0].time < before.first) {
            const added = indexAtOrBefore(chartTimesRef.current, before.first);
            timeScale.setVisibleLogicalRange({from: range.from + added, to: range.to + added});
        }
        shownRef.current = {key, first: points[0]?.time ?? null, length: points.length};
        setShownBars(kept);
        setShownFor(`${instrumentId}|${tf}`);
        setHoverIndex(null);
    }, [bars, timeZone, precision, instrumentId, tf]);

    // Indicators for exactly the bars on the chart (main panel only).
    const indicatorParams = useMemo<IGetIndicatorsParams | null>(() => {
        if (!indicators || !shownBars.length || shownFor !== `${instrumentId}|${tf}`) {
            return null;
        }
        return {
            instrument: instrumentId,
            tf,
            from: shownBars[0].time,
            to: shownBars[shownBars.length - 1].time + (TF_SECONDS[tf] ?? 60),
            modules: indicators.modules,
            partners: indicators.partners,
            sdTf: indicators.sdTf,
        };
    }, [indicators, shownBars, shownFor, instrumentId, tf]);
    const {data: overlayData, isFetching: overlaysLoading} = useGetIndicators(indicatorParams);
    // What TradingView shows at the last bar: objects not removed yet. keepPreviousData keeps the
    // last answer while a new one loads: never draw an answer meant for another instrument / timeframe.
    const overlays = useMemo(() => {
        if (!indicators?.modules.length || !overlayData
            || overlayData.instrument !== instrumentId || overlayData.tf !== tf) {
            return [];
        }
        return overlayData.objects.filter((o) => o.removedAt === null);
    }, [overlayData, indicators, instrumentId, tf]);

    // SD dots as series markers; SMT-F as boxes. Both in chart (zone-shifted) time.
    useEffect(() => {
        const markers: SeriesMarker<Time>[] = overlays
            .filter((o) => o.module === 'sd' && o.anchorTime !== null)
            .map((o) => ({
                time: toChartTime(o.anchorTime as number, timeZone),
                position: o.side === 'bear' ? 'aboveBar' as const : 'belowBar' as const,
                shape: 'circle' as const,
                color: o.side === 'bear' ? colors.sdBear : colors.sdBull,
                size: 0.8,
                id: `${o.module}-${o.timeStart}-${o.side}`,
            }))
            .sort((a, b) => (a.time as number) - (b.time as number));
        markersRef.current?.setMarkers(markers);

        const boxes: IOverlayBox[] = overlays
            .filter((o) => o.module === 'smt_fill' && o.priceTop !== null && o.priceBottom !== null
                && o.timeStart !== null && o.timeEnd !== null)
            .map((o) => ({
                from: toChartTime(o.timeStart as number, timeZone),
                to: toChartTime(o.timeEnd as number, timeZone),
                top: o.priceTop as number,
                bottom: o.priceBottom as number,
                fill: o.side === 'bull' ? colors.smtBullFill : colors.smtBearFill,
                line: o.side === 'bull' ? colors.smtBullLine : colors.smtBearLine,
                label: o.text ?? '',
                labelColor: colors.text,
            }));
        boxesRef.current?.setBoxes(boxes, chartTimesRef.current, TF_SECONDS[tf] ?? 60);
    }, [overlays, timeZone, tf, shownBars]);

    // Tooltips of the SD dots on each chart bar, for the legend.
    const notesByBar = useMemo(() => {
        const map = new Map<number, string[]>();
        for (const o of overlays) {
            if (o.module === 'sd' && o.anchorTime !== null && o.tooltip) {
                map.set(o.anchorTime, [...(map.get(o.anchorTime) ?? []), o.tooltip]);
            }
        }
        return map;
    }, [overlays]);

    // hoverIndex can briefly point into the previous data set (timeframe switch): fall back to the last bar.
    const shown = shownBars;
    const legendIndex = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < shown.length ? hoverIndex : shown.length - 1;
    const legendBar = shown[legendIndex] ?? null;
    const legendPrev = shown[legendIndex - 1]?.close ?? null;
    const legendNotes = legendBar ? notesByBar.get(legendBar.time) ?? [] : [];

    const lastBar = bars.length ? bars[bars.length - 1] : null;
    const prevClose = bars.length > 1 ? bars[bars.length - 2].close : null;
    const lastChange = lastBar && prevClose ? ((lastBar.close - prevClose) / prevClose) * 100 : null;
    const lastUp = lastChange === null || lastChange >= 0;

    const sourceLabel = source
        ? translate(source.native ? 'source_oanda' : 'source_resampled', {tf: source.tf})
        : null;
    const showNoData = !isError && !!firstPage?.noData;
    const showLoader = isLoading && !bars.length;

    return (
        <section
            className={classNames(classes.panel, {[classes.partner]: role === 'partner'})}
            aria-label={`${title} ${tf}`}
        >
            <header className={classes.header}>
                <div className={classes.titleBlock}>
                    <h2>{title}</h2>
                    <span className={classes.meta}>
                        <span className={classNames(classes.roleBadge, {[classes.roleBadgePartner]: role === 'partner'})}>
                            {translate(role === 'main' ? 'main_chart' : 'partner_chart')}
                        </span>
                        <span>{instrumentId}</span>
                        <span className={classes.badge}>{tf}</span>
                        {sourceLabel ? <span className={classes.badge}>{sourceLabel}</span> : null}
                    </span>
                </div>
                {lastBar
                    ? (
                        <div className={classes.price}>
                            <AnimatePresence mode='popLayout' initial={false}>
                                <motion.span
                                    key={lastBar.close}
                                    className={classNames(classes.last, lastUp ? classes.up : classes.down)}
                                    initial={{opacity: 0, y: lastUp ? 6 : -6}}
                                    animate={{opacity: 1, y: 0}}
                                    exit={{opacity: 0}}
                                    transition={{duration: 0.2}}
                                >
                                    {formatPrice(lastBar.close, precision)}
                                </motion.span>
                            </AnimatePresence>
                            <span className={classNames(classes.change, lastUp ? classes.up : classes.down)}>
                                {formatPercent(lastChange)} · {formatTime(lastBar.time, timeZone, lang, false)}
                            </span>
                        </div>
                    )
                    : null}
            </header>
            <div className={classes.body}>
                <OhlcLegendComponent bar={legendBar} previousClose={legendPrev} precision={precision} timeZone={timeZone}
                                     notes={legendNotes}/>
                <div ref={containerRef} className={classes.canvas}/>
                {isFetchingNextPage ? <span className={classes.history}>{translate('loading_history')}</span> : null}
                {!isFetchingNextPage && overlaysLoading && indicators?.modules.length
                    ? <span className={classes.history}>{translate('ind_loading')}</span>
                    : null}
                {showLoader ? <LoaderComponent/> : null}
                {showNoData ? <PanelStateComponent kind='no-data' instrument={instrumentId}/> : null}
                {isError ? <PanelStateComponent kind='error' instrument={instrumentId} onRetry={refetch}/> : null}
            </div>
        </section>
    );
}

export default ChartPanelComponent;
