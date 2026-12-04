import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import {
    CandlestickData,
    CandlestickSeries,
    ColorType,
    createChart,
    createSeriesMarkers,
    IChartApi,
    ISeriesApi,
    ISeriesMarkersPluginApi,
    LogicalRange,
    MouseEventParams,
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
import colors from 'assets/styles/abstracts/color';
import {formatTime, LOCALE_BY_LANG, toChartTime} from 'core/helpers/time-zone';
import {detectPrecision, formatPercent, formatPrice} from 'core/helpers/price-format';
import LoaderComponent from 'core/shared/loader/loader.component';
import useLocalization from 'assets/lang';
import {useGetCandleHistory, useGetIndicators} from '../../actions/chart.query';
import {indexAtOrBefore, mergeBars, mergePages, parseSource} from '../../helpers/bars';
import {useLiveFeed} from '../../helpers/live-feed';
import {ChartMapper} from '../../helpers/drawings/mapper';
import {DrawingsPrimitive} from '../../helpers/drawings/drawings-primitive';
import {useDrawingInteraction} from '../../helpers/drawings/use-drawing-interaction';
import {luminance} from '../../helpers/drawings/tools';
import DrawingEditorComponent from '../drawing-editor/drawing-editor.component';
import {BoxesPrimitive} from '../../helpers/boxes-primitive';
import {buildOverlays, IOverlayNote} from '../../helpers/overlays';
import {IBar, IGetIndicatorsParams, ILiveState} from '../../chart';
import OhlcLegendComponent from '../ohlc-legend/ohlc-legend.component';
import PanelStateComponent from '../panel-state/panel-state.component';
import {useChartPanelStyles} from './chart-panel.style';
import {IChartPanel} from './chart-panel';

// Live bars kept per chart; older ones are in the stored history by then.
const LIVE_KEEP = 3000;
// Legend / header refresh while ticks arrive (the candle itself updates on every tick).
const LIVE_RENDER_MS = 200;

// Tooltip of an indicator marker, shown while the pointer is on it (as on TradingView).
interface ITip {
    x: number;
    y: number;
    below: boolean;
    lines: string[];
}

interface IShown {
    key: string;
    first: number | null;   // chart time of the first bar on screen data
    length: number;
}

function ChartPanelComponent({instrumentId, title, role, tf, timeZone, registerSync, indicators, draw}: IChartPanel) {

    const translate = useLocalization();
    const classes = useChartPanelStyles();
    const lang = useStore('lang');

    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
    const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
    const boxesRef = useRef<BoxesPrimitive | null>(null);
    const drawingsRef = useRef<DrawingsPrimitive | null>(null);
    const mapperRef = useRef<ChartMapper | null>(null);
    const tfRef = useRef(tf);
    tfRef.current = tf;
    const shownRef = useRef<IShown>({key: '', first: null, length: 0});
    // Parallel arrays of what the chart holds: chart (display) times and the real bars.
    const chartTimesRef = useRef<number[]>([]);
    const shownBarsRef = useRef<IBar[]>([]);
    const loadMoreRef = useRef<() => void>(() => undefined);
    const [hoverIndex, setHoverIndex] = useState<number | null>(null);
    const notesRef = useRef<Map<number, IOverlayNote[]>>(new Map());
    const [tip, setTip] = useState<ITip | null>(null);
    // Same bars as shownBarsRef, as state so the legend re-renders when they change.
    const [shownBars, setShownBars] = useState<IBar[]>([]);
    // Which instrument|tf shownBars belong to: right after a switch they are still the old ones.
    const [shownFor, setShownFor] = useState('');
    // Bars from the live stream (OANDA's newest candles + ticks), drawn over the stored history.
    const liveRef = useRef<IBar[]>([]);
    const [liveVersion, setLiveVersion] = useState(0);
    const [liveState, setLiveState] = useState<ILiveState>('connecting');
    const timeZoneRef = useRef(timeZone);
    timeZoneRef.current = timeZone;
    const renderTimerRef = useRef<number | null>(null);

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
        // The user's drawings: real UTC times of the bars on screen map them to pixels.
        const mapper = new ChartMapper(chart, series, () => shownBarsRef.current, () => TF_SECONDS[tfRef.current] ?? 60);
        const drawingsLayer = new DrawingsPrimitive(mapper, {target: '', stop: '', rr: 'RR', text: ''});
        series.attachPrimitive(drawingsLayer);
        mapperRef.current = mapper;
        drawingsRef.current = drawingsLayer;

        const handleRange = (range: LogicalRange | null) => {
            if (range && range.from < LOAD_MORE_THRESHOLD) {
                loadMoreRef.current();
            }
        };
        const handleMove = (param: MouseEventParams) => {
            const time = param.time as number | undefined;
            const index = time === undefined ? null : indexAtOrBefore(chartTimesRef.current, time);
            setHoverIndex(index);
            // Marker tooltip: only when the pointer is on the marker above the high / below the low.
            let next: ITip | null = null;
            const bar = index !== null && index >= 0 ? shownBarsRef.current[index] : undefined;
            const list = bar ? notesRef.current.get(bar.time) : undefined;
            const point = param.point;
            if (bar && list?.length && point && time !== undefined && chartTimesRef.current[index as number] === time) {
                const x = chart.timeScale().timeToCoordinate(time as Time);
                const yHigh = series.priceToCoordinate(bar.high);
                const yLow = series.priceToCoordinate(bar.low);
                const bears = list.filter((n) => n.side === 'bear').map((n) => n.text);
                const bulls = list.filter((n) => n.side === 'bull').map((n) => n.text);
                if (x !== null && Math.abs(point.x - x) <= 10) {
                    if (bears.length && yHigh !== null && point.y <= yHigh + 4 && point.y >= yHigh - 36) {
                        next = {x, y: yHigh - 24, below: false, lines: bears};
                    } else if (bulls.length && yLow !== null && point.y >= yLow - 4 && point.y <= yLow + 36) {
                        next = {x, y: yLow + 24, below: true, lines: bulls};
                    }
                }
            }
            setTip((prev) => (prev === next || (prev && next && prev.x === next.x && prev.y === next.y
                && prev.lines.join('|') === next.lines.join('|')) ? prev : next));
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
            drawingsRef.current = null;
            mapperRef.current = null;
        };
    }, []);

    useEffect(() => {
        drawingsRef.current?.setLabels({
            target: translate('draw_target'),
            stop: translate('draw_stop'),
            rr: 'RR',
            text: translate('draw_text_placeholder'),
        });
    }, [translate]);

    // Background, grid and candle colours from the chart settings.
    const {appearance} = draw;
    useEffect(() => {
        const chart = chartRef.current;
        const series = seriesRef.current;
        if (!chart || !series) {
            return;
        }
        const custom = appearance.background !== 'default';
        const light = custom && luminance(appearance.background) > 0.6;
        const gridColor = light ? 'rgba(42, 46, 57, 0.07)' : colors.chartGrid;
        const border = light ? 'rgba(42, 46, 57, 0.18)' : colors.border;
        chart.applyOptions({
            layout: {
                background: {type: ColorType.Solid, color: custom ? appearance.background : 'transparent'},
                textColor: light ? '#434651' : colors.textMuted,
            },
            grid: {
                vertLines: {visible: appearance.grid, color: gridColor},
                horzLines: {visible: appearance.grid, color: gridColor},
            },
            rightPriceScale: {borderColor: border},
            timeScale: {borderColor: border},
        });
        series.applyOptions({
            upColor: appearance.upColor,
            downColor: appearance.downColor,
            borderUpColor: appearance.upColor,
            borderDownColor: appearance.downColor,
            wickUpColor: appearance.upColor,
            wickDownColor: appearance.downColor,
        });
    }, [appearance]);

    const {selected: selectedDrawing} = useDrawingInteraction({
        panelId: `${role}:${instrumentId}`,
        instrument: instrumentId,
        containerRef,
        chartRef,
        primitiveRef: drawingsRef,
        mapperRef,
        tool: draw.tool,
        magnet: draw.magnet,
        hideAll: draw.hideAll,
        defaults: appearance,
        drawings: draw.drawings,
        upsert: draw.upsert,
        remove: draw.remove,
        undo: draw.undo,
        onToolDone: draw.onToolDone,
    });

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

    // Another instrument / timeframe: the live bars of the previous one must go.
    useEffect(() => {
        liveRef.current = [];
        setLiveState('connecting');
    }, [instrumentId, tf]);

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
        for (const bar of mergeBars(bars, liveRef.current)) {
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
    }, [bars, timeZone, precision, instrumentId, tf, liveVersion]);

    // Live: open the stream once the newest stored bars are here; it fills what came after them.
    const historyLast = firstPage?.bars.length ? firstPage.bars[firstPage.bars.length - 1].time : null;
    const liveEnabled = !!firstPage && !isError;

    const scheduleRender = useCallback(
        () => {
            if (renderTimerRef.current !== null) {
                return;
            }
            renderTimerRef.current = window.setTimeout(() => {
                renderTimerRef.current = null;
                setShownBars(shownBarsRef.current.slice());
            }, LIVE_RENDER_MS);
        },
        [],
    );

    useEffect(() => () => {
        if (renderTimerRef.current !== null) {
            window.clearTimeout(renderTimerRef.current);
        }
    }, []);

    const handleLiveBars = useCallback(
        (incoming: IBar[]) => {
            liveRef.current = mergeBars(liveRef.current, incoming).slice(-LIVE_KEEP);
            setLiveVersion((v) => v + 1);
        },
        [],
    );

    // One bar changed: update the candle in place (no full redraw on every tick).
    const handleLiveBar = useCallback(
        (bar: IBar) => {
            liveRef.current = mergeBars(liveRef.current, [bar]).slice(-LIVE_KEEP);
            const series = seriesRef.current;
            if (!series) {
                return;
            }
            const time = toChartTime(bar.time, timeZoneRef.current);
            const point = {time, open: bar.open, high: bar.high, low: bar.low, close: bar.close};
            const times = chartTimesRef.current;
            const kept = shownBarsRef.current;
            const lastTime = times.length ? times[times.length - 1] : -Infinity;
            if (time > lastTime) {
                series.update(point);
                times.push(time);
                kept.push(bar);
            } else if (time === lastTime) {
                series.update(point);
                kept[kept.length - 1] = bar;
            } else {
                const index = indexAtOrBefore(times, time);
                if (index < 0 || times[index] !== time) {
                    setLiveVersion((v) => v + 1);   // a bar inside a gap: redraw everything
                    return;
                }
                series.update(point, true);
                kept[index] = bar;
            }
            scheduleRender();
        },
        [scheduleRender],
    );

    useLiveFeed(instrumentId, tf, historyLast, liveEnabled, {
        onBars: handleLiveBars,
        onBar: handleLiveBar,
        onState: setLiveState,
    });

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
            ssmtMode: indicators.ssmtMode,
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

    // Everything the ported modules draw, in chart (zone-shifted) time.
    const shapes = useMemo(() => buildOverlays(overlays, timeZone), [overlays, timeZone]);
    notesRef.current = shapes.notes;
    useEffect(() => {
        markersRef.current?.setMarkers(shapes.markers);
        boxesRef.current?.setShapes(shapes.boxes, shapes.segments, chartTimesRef.current, TF_SECONDS[tf] ?? 60);
    }, [shapes, tf, shownBars]);

    // hoverIndex can briefly point into the previous data set (timeframe switch): fall back to the last bar.
    const shown = shownBars;
    const legendIndex = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < shown.length ? hoverIndex : shown.length - 1;
    const legendBar = shown[legendIndex] ?? null;
    const legendPrev = shown[legendIndex - 1]?.close ?? null;

    const lastBar = shown.length ? shown[shown.length - 1] : null;
    const prevClose = shown.length > 1 ? shown[shown.length - 2].close : null;
    const lastChange = lastBar && prevClose ? ((lastBar.close - prevClose) / prevClose) * 100 : null;
    const lastUp = lastChange === null || lastChange >= 0;

    const sourceLabel = source
        ? translate(source.native ? 'source_oanda' : 'source_resampled', {tf: source.tf})
        : null;
    const showNoData = !isError && !!firstPage?.noData && !shownBars.length;
    const showLoader = isLoading && !bars.length;

    return (
        <section
            className={classNames(classes.panel, {[classes.partner]: role === 'partner'})}
            aria-label={`${title} ${tf}`}
            onPointerDownCapture={draw.onFocus}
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
                        {liveEnabled
                            ? (
                                <span className={classNames(classes.live, classes[`live_${liveState}`])}
                                      title={translate(`live_${liveState}_hint`)}>
                                    <span className={classes.liveDot}/>
                                    {translate(`live_${liveState}`)}
                                </span>
                            )
                            : null}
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
                <OhlcLegendComponent bar={legendBar} previousClose={legendPrev} precision={precision} timeZone={timeZone}/>
                <div ref={containerRef} className={classes.canvas}/>
                {tip
                    ? (
                        <div
                            className={classes.tip}
                            role='tooltip'
                            style={{
                                left: tip.x,
                                top: (containerRef.current?.offsetTop ?? 0) + tip.y,
                                transform: tip.below ? 'translate(-50%, 6px)' : 'translate(-50%, calc(-100% - 6px))',
                            }}
                        >
                            {tip.lines.map((line, i) => <div key={i}>{line}</div>)}
                        </div>
                    )
                    : null}
                <AnimatePresence>
                    {selectedDrawing && !draw.hideAll
                        ? <DrawingEditorComponent key={selectedDrawing.id} drawing={selectedDrawing}
                                                  onChange={draw.upsert} onRemove={draw.remove}/>
                        : null}
                </AnimatePresence>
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
