import {MouseEvent as ReactMouseEvent, useCallback, useEffect, useMemo, useRef, useState} from 'react';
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
    PriceScaleMode,
    Time,
    UTCTimestamp,
} from 'lightweight-charts';
import {useDispatch} from 'react-redux';
import {useStore} from 'store/store.config';
import {removeTechnical, updateTechnical} from 'store/store.reducer';
import {
    candleOptions,
    chartOptions,
    INITIAL_VISIBLE_BARS,
    LOAD_MORE_THRESHOLD,
    AUTO_SCALE_EVENT,
    TF_SECONDS,
    isSecondsTf,
} from 'core/configs/chart.config';
import colors from 'assets/styles/abstracts/color';
import {formatTime, LOCALE_BY_LANG, tickMarkText, toChartTime} from 'core/helpers/time-zone';
import {detectPrecision, formatPrice} from 'core/helpers/price-format';
import LoaderComponent from 'core/shared/loader/loader.component';
import useLocalization from 'assets/lang';
import SymbolLogo from 'assets/images/icons/symbol-logo.icon';
import {useGetCandleHistory, useGetCompareCandles, useGetIndicators, useGetReplayFrames} from '../../actions/chart.query';
import {indexAtOrBefore, mergeBars, mergePages, parseSource} from '../../helpers/bars';
import {flattenFrames, frameToBar, lastPerCandle, PREFETCH_FRAMES, useThrottled} from '../../helpers/replay';
import {useLiveFeed} from '../../helpers/live-feed';
import {attachPriceScaleWheel} from '../../helpers/price-scale-wheel';
import {IDrawing} from '../../helpers/drawings/drawings';
import {ChartMapper} from '../../helpers/drawings/mapper';
import {DrawingsPrimitive} from '../../helpers/drawings/drawings-primitive';
import {useDrawingInteraction} from '../../helpers/drawings/use-drawing-interaction';
import {luminance, newDrawingId} from '../../helpers/drawings/tools';
import DrawingSettingsComponent from '../drawing-settings/drawing-settings.component';
import ChartNavComponent from '../chart-nav/chart-nav.component';
import ChartMenuComponent from '../chart-menu/chart-menu.component';
import {IChartMenuState} from '../chart-menu/chart-menu';
import {IPaperOrderType, IPaperSide} from '../../models/paper-account.model';
import PaperOverlayComponent from '../paper-overlay/paper-overlay.component';
import {IOverlayGeometry, IPaperDraft} from '../paper-overlay/paper-overlay';
import {bracketDistance, pendingType, readInstantOrders, symbolName} from '../../helpers/paper';
import {IPanelSnapshot, IRect, paintPaper} from '../../helpers/snapshot';
import {BoxesPrimitive} from '../../helpers/boxes-primitive';
import {BarCountdownPrimitive} from '../../helpers/bar-countdown-primitive';
import {DisplaySeries} from '../../helpers/chart-type';
import {buildOverlays, htfTimeLabel, IOverlayNote, withFormingHtf} from '../../helpers/overlays';
import {useSubTfBars} from '../../helpers/use-sub-tf-bars';
import {DEFAULT_INDICATOR_PARAMS} from '../../helpers/indicator-params';
import {IBar, IGetIndicatorsParams, IIndicatorParams, ILiveState} from '../../chart';
import {TECHNICAL_BY_ID, technicalTitle} from '../../helpers/technicals/catalog';
import {ITechnicalView, useTechnicals} from '../../helpers/technicals/use-technicals';
import OhlcLegendComponent from '../ohlc-legend/ohlc-legend.component';
import BuySellComponent from '../buy-sell/buy-sell.component';
import IndicatorLegendComponent from '../indicator-legend/indicator-legend.component';
import LegendRowComponent from '../indicator-legend/legend-row.component';
import {useIndicatorLegendStyles} from '../indicator-legend/indicator-legend.style';
import {ILegendValue} from '../indicator-legend/indicator-legend';
import {tfLabel} from '../chart-toolbar/chart-toolbar.component';
import PanelStateComponent from '../panel-state/panel-state.component';
import {useChartPanelStyles} from './chart-panel.style';
import {IChartPanel} from './chart-panel';

const toRect = (r: DOMRect): IRect => ({x: r.left, y: r.top, w: r.width, h: r.height});
// TradingView: the last price line and label are green / red by the last bar's direction,
// whatever color the candle bodies are set to (white bodies would hide them otherwise).
const markLastPrice = (series: ISeriesApi<'Candlestick'>, bar?: {open: number; close: number}): void => {
    if (!bar) {
        return;
    }
    const color = bar.close >= bar.open ? colors.bull : colors.bear;
    if (series.options().priceLineColor !== color) {
        series.applyOptions({priceLineColor: color});
    }
};
const compact = new Intl.NumberFormat('en-US', {notation: 'compact', maximumFractionDigits: 2});

// Live bars kept per chart; older ones are in the stored history by then.
const LIVE_KEEP = 3000;
// Legend / header refresh while ticks arrive (the candle itself updates on every tick).
const LIVE_RENDER_MS = 200;
// More replay frames than this in one move (a jump): redraw everything instead of bar by bar.
const REPLAY_BATCH = 40;
// Replay: indicators are asked again no more often than this while the clock runs.
const REPLAY_INDICATORS_MS = 800;
// Empty bars right of the last one at first sight. With SD on they leave room for its HTF candles
// (Pine startOffset 25 + 4 candles, 4 bars apart, + the TF tag / 0.5 line).
const RIGHT_PAD_BARS = 4;
// SD: room for the HTF candle groups right of the last bar (Pine offsets) plus their labels.
const sdRightPad = (p: IIndicatorParams): number => {
    const groups = 1 + Number(p.sdExtra1On) + Number(p.sdExtra2On);
    const step = p.sdNumCandles * p.sdSpacing + p.sdSpacing * 3;
    return p.sdStartOffset + (groups - 1) * step + p.sdNumCandles * p.sdSpacing + 9;
};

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

function ChartPanelComponent({
    instrumentId, title, sourceName, hasLive, role, tf, timeZone, registerSync, indicators, draw, replay, picking, onPick, paper, trade, snapshotKey, onSnapshotRegister,
    onIndicatorSettings, onIndicatorHide, onIndicatorRemove, onIndicatorFavorite, indicatorFavorite, onIndicatorRefresh, onChartSettings, onSymbolClick, indicatorLegend, onTechnicalSettings,
}: IChartPanel) {

    const translate = useLocalization();
    const classes = useChartPanelStyles();
    const lang = useStore('lang');

    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    // A picture of the chart as it was before a symbol / interval switch: it melts into the new chart.
    const ghostRef = useRef<HTMLCanvasElement>(null);
    const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
    const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
    const boxesRef = useRef<BoxesPrimitive | null>(null);
    const countdownRef = useRef<BarCountdownPrimitive | null>(null);
    const displayRef = useRef<DisplaySeries | null>(null);   // bars / line / area / ... over the hidden candles
    const drawingsRef = useRef<DrawingsPrimitive | null>(null);
    const mapperRef = useRef<ChartMapper | null>(null);
    const tfRef = useRef(tf);
    const sdOn = !!indicators?.modules.includes('sd');
    const rightPad = sdOn ? sdRightPad(indicators?.style ?? DEFAULT_INDICATOR_PARAMS) : RIGHT_PAD_BARS;
    const rightPadRef = useRef(rightPad);
    // More HTF groups (#2 / #3 switched on): widen the empty space right of the last bar to fit them.
    useEffect(() => {
        const grew = rightPad > rightPadRef.current;
        rightPadRef.current = rightPad;
        const timeScale = chartRef.current?.timeScale();
        const range = timeScale?.getVisibleLogicalRange();
        const count = chartTimesRef.current.length;
        if (grew && timeScale && range && count && range.to > count - 1) {
            timeScale.setVisibleLogicalRange({from: range.from, to: count + rightPad});
        }
    }, [rightPad]);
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
    // Replay: which start the frames on the chart belong to, and how many of them are applied.
    const appliedRef = useRef({key: '', count: 0});
    const [liveVersion, setLiveVersion] = useState(0);
    const [liveState, setLiveState] = useState<ILiveState>('connecting');
    const timeZoneRef = useRef(timeZone);
    timeZoneRef.current = timeZone;
    const renderTimerRef = useRef<number | null>(null);
    const replayOn = !!replay;
    const replayOnRef = useRef(replayOn);
    replayOnRef.current = replayOn;
    const pickingRef = useRef(picking);
    pickingRef.current = picking;
    const onPickRef = useRef(onPick);
    onPickRef.current = onPick;
    const [pickX, setPickX] = useState<number | null>(null);
    // Replay chooser: the bars right of the hovered one (hidden after the click) are dimmed up to the price scale.
    const [pickDim, setPickDim] = useState<{left: number; width: number} | null>(null);

    // isPreviousData: the bars on screen still belong to the symbol / interval switched away from.
    const {data, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isPreviousData} =
        useGetCandleHistory(instrumentId, tf, replay?.anchor ?? null);

    // Replay: this chart's own frames from the anchor (the partner's minutes differ from the main's).
    const {
        data: replayData,
        fetchNextPage: fetchMoreFrames,
        hasNextPage: moreFrames,
        isFetchingNextPage: fetchingFrames,
    } = useGetReplayFrames(replay ? instrumentId : null, tf, replay?.step ?? tf, replay?.anchor ?? null);
    const replayPage0 = replayData?.pages[0];
    const replayFrames = useMemo(() => flattenFrames(replayData?.pages), [replayData]);
    const replayKey = replay ? `${instrumentId}|${tf}|${replay.step}|${replay.anchor}` : '';

    // In replay the stored history stops where the candle forming at the start begins.
    const replayAnchor = replay?.anchor ?? null;
    const bars = useMemo(() => {
        const all = mergePages(data?.pages ?? []);
        if (replayAnchor === null) {
            return all;
        }
        const cut = replayPage0?.bucket ?? replayAnchor - (TF_SECONDS[tf] ?? 60);
        return all.filter((b) => b.time < cut);
    }, [data, replayAnchor, replayPage0, tf]);
    const firstPage = data?.pages[0];
    const source = parseSource(firstPage?.source ?? null);
    const detectedPrecision = useMemo(() => detectPrecision(bars.map((b) => b.close)), [bars]);
    // Settings › Symbol › Precision overrides what the prices themselves show.
    const precision = draw.appearance.precision ?? detectedPrecision;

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
        const countdown = new BarCountdownPrimitive();
        series.attachPrimitive(countdown);
        countdownRef.current = countdown;
        displayRef.current = new DisplaySeries(chart);
        // The user's drawings: real UTC times of the bars on screen map them to pixels.
        const mapper = new ChartMapper(chart, series, () => shownBarsRef.current, () => TF_SECONDS[tfRef.current] ?? 60);
        const drawingsLayer = new DrawingsPrimitive(mapper, {amount: '', pnl: '', openPnl: '', qty: '', rr: '', target: '', stop: '', closedPnl: '', text: ''});
        series.attachPrimitive(drawingsLayer);
        mapperRef.current = mapper;
        drawingsRef.current = drawingsLayer;

        const handleRange = (range: LogicalRange | null) => {
            if (range && range.from < LOAD_MORE_THRESHOLD) {
                loadMoreRef.current();
            }
        };
        // Replay start: the clicked candle is the last one shown.
        const handleClick = (param: MouseEventParams) => {
            const time = param.time as number | undefined;
            if (!pickingRef.current || time === undefined) {
                return;
            }
            const index = indexAtOrBefore(chartTimesRef.current, time);
            const bar = shownBarsRef.current[index];
            if (bar) {
                const next = shownBarsRef.current[index + 1];
                onPickRef.current(next ? next.time : bar.time + (TF_SECONDS[tfRef.current] ?? 60));
            }
        };
        const handleMove = (param: MouseEventParams) => {
            const time = param.time as number | undefined;
            const index = time === undefined ? null : indexAtOrBefore(chartTimesRef.current, time);
            setHoverIndex(index);
            if (pickingRef.current) {
                const x = time === undefined ? null : chart.timeScale().timeToCoordinate(time as Time);
                setPickX(x === null ? null : x);
                const plotWidth = chart.timeScale().width();
                const left = x === null ? null : x + chart.timeScale().options().barSpacing / 2;
                setPickDim(left === null || left >= plotWidth ? null : {left, width: plotWidth - left});
            }
            // Marker tooltip: only when the pointer is on the marker above the high / below the low.
            let next: ITip | null = null;
            const bar = index !== null && index >= 0 ? shownBarsRef.current[index] : undefined;
            const list = bar ? notesRef.current.get(bar.time) : undefined;
            const point = param.point;
            // SD dots of the HTF candles right of the last bar.
            const hit = point ? boxes.htfDotAt(point.x, point.y) : null;
            if (hit && hit.dot.tooltip) {
                const below = hit.dot.side === 'bull';
                next = {x: hit.x, y: below ? hit.y + 8 : hit.y - 8, below, lines: [hit.dot.tooltip]};
            } else if (bar && list?.length && point && time !== undefined && chartTimesRef.current[index as number] === time) {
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
        chart.subscribeClick(handleClick);
        const detachWheel = attachPriceScaleWheel(element, chart, series);

        return () => {
            detachWheel();
            chart.timeScale().unsubscribeVisibleLogicalRangeChange(handleRange);
            chart.unsubscribeCrosshairMove(handleMove);
            chart.unsubscribeClick(handleClick);
            countdown.dispose();
            chart.remove();
            chartRef.current = null;
            seriesRef.current = null;
            markersRef.current = null;
            boxesRef.current = null;
            countdownRef.current = null;
            displayRef.current = null;
            drawingsRef.current = null;
            mapperRef.current = null;
        };
    }, []);

    // Demo account: the order / position lines over the chart, and their pixel <-> price mapping.
    const precisionRef = useRef(precision);
    const barTimesRef = useRef<{bars: IBar[]; times: number[]}>({bars: [], times: []});
    precisionRef.current = precision;
    const overlayGeometry = useMemo<IOverlayGeometry>(() => ({
        y: (price) => seriesRef.current?.priceToCoordinate(price) ?? null,
        price: (y) => seriesRef.current?.coordinateToPrice(y) ?? null,
        // The candle a time falls in; inside the forming (last) candle: that candle.
        x: (time) => {
            const bars = shownBarsRef.current;
            if (barTimesRef.current.bars !== bars) {
                barTimesRef.current = {bars, times: bars.map((b) => b.time)};
            }
            const i = indexAtOrBefore(barTimesRef.current.times, time);
            return i >= 0 && bars[i] ? mapperRef.current?.x(bars[i].time) ?? null : null;
        },
        plotWidth: () => chartRef.current?.timeScale().width() ?? 0,
        round: (price) => Number(price.toFixed(precisionRef.current)),
        format: (price) => price.toFixed(precisionRef.current),
        market: () => shownBarsRef.current[shownBarsRef.current.length - 1]?.close ?? null,
        distance: () => bracketDistance(shownBarsRef.current),
    }), []);
    // Right click: TradingView's chart menu at the clicked price.
    const [tradeMenu, setTradeMenu] = useState<IChartMenuState | null>(null);
    const selectDrawingRef = useRef<(id: string | null) => void>(() => undefined);
    const handleContextMenu = useCallback((e: ReactMouseEvent<HTMLDivElement>) => {
        e.preventDefault();
        const series = seriesRef.current;
        const bars = shownBarsRef.current;
        const last = bars[bars.length - 1];
        const body = e.currentTarget.parentElement?.getBoundingClientRect();
        const canvas = e.currentTarget.getBoundingClientRect();
        if (!series || !body || draw.tool !== 'cursor') {
            return;
        }
        const raw = series.coordinateToPrice(e.clientY - canvas.top);
        if (raw === null || raw <= 0) {
            return;
        }
        // On a drawing: it gets selected and the menu is the drawing's own (TradingView).
        const hit = draw.hideAll ? null : drawingsRef.current?.findAt(e.clientX - canvas.left, e.clientY - canvas.top) ?? null;
        if (hit) {
            selectDrawingRef.current(hit.id);
        }
        // On the indicator's own objects (an SMT-F box, an SMT line): the indicator's menu.
        const onIndicator = !hit && !!onIndicatorSettings
            && !!boxesRef.current?.hitAt(e.clientX - canvas.left, e.clientY - canvas.top);
        setTradeMenu({
            x: e.clientX - body.left,
            y: e.clientY - body.top,
            price: Number(raw.toFixed(precision)),
            market: last?.close ?? null,
            drawingId: hit?.id,
            indicator: onIndicator,
        });
    }, [draw.tool, draw.hideAll, precision, onIndicatorSettings]);
    // Reset chart view: the default bar spacing at the latest bar, the price scale back to auto.
    const handleResetView = useCallback(() => {
        const chart = chartRef.current;
        if (!chart) {
            return;
        }
        chart.timeScale().resetTimeScale();
        chart.priceScale('right').applyOptions({autoScale: true});
    }, []);
    // TradingView's navigation buttons: shown while the pointer is in the lower part of the chart.
    const [navShown, setNavShown] = useState(false);
    const handleNavHover = useCallback((e: ReactMouseEvent<HTMLElement>) => {
        const box = containerRef.current?.getBoundingClientRect();
        const near = !!box && e.clientY > box.bottom - 150 && e.clientY < box.bottom - 26
            && e.clientX < box.left + (chartRef.current?.timeScale().width() ?? box.width);
        setNavShown((v) => (v === near ? v : near));
    }, []);
    const handleNavLeave = useCallback(() => setNavShown(false), []);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (e.altKey && e.code === 'KeyR' && !el?.closest('input, textarea, [contenteditable="true"]')) {
                e.preventDefault();
                handleResetView();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [handleResetView]);
    const handleRemoveDrawings = useCallback(() => {
        draw.drawings.forEach((d) => draw.remove(d.id));
    }, [draw]);
    const handleCloseMenu = useCallback(() => setTradeMenu(null), []);
    // Camera: the chart's own screenshot (candles, indicator, drawings) + the demo lines painted on it.
    const snapshotRef = useRef<() => IPanelSnapshot | null>(() => null);
    snapshotRef.current = () => {
        const chart = chartRef.current;
        const el = containerRef.current;
        if (!chart || !el) {
            return null;
        }
        const canvas = chart.takeScreenshot();
        const ctx = canvas.getContext('2d');
        if (ctx && paper) {
            ctx.save();
            const scale = canvas.width / Math.max(1, el.clientWidth);
            ctx.scale(scale, scale);
            paintPaper(ctx, paper.orders, paper.positions, paper.lotSize, overlayGeometry, (side, type) =>
                `${translate(side === 'buy' ? 'paper_buy' : 'paper_sell')} ${translate(`paper_type_${type}`)}`.toUpperCase());
            ctx.restore();
        }
        const bars = shownBarsRef.current;
        const last = bars[bars.length - 1];
        const f = (v: number) => formatPrice(v, precision);
        return {
            canvas,
            title: `${symbolName(instrumentId)} ${title} · ${tf} · ${sourceName}${replay ? ' · Replay' : ''}`,
            subtitle: last ? `O ${f(last.open)}  H ${f(last.high)}  L ${f(last.low)}  C ${f(last.close)}` : '',
            rect: toRect(el.getBoundingClientRect()),
            panelRect: toRect((el.closest('section') ?? el.parentElement?.parentElement ?? el).getBoundingClientRect()),
        };
    };
    useEffect(() => {
        if (!snapshotKey || !onSnapshotRegister) {
            return undefined;
        }
        onSnapshotRegister(snapshotKey, () => snapshotRef.current());
        return () => onSnapshotRegister(snapshotKey, null);
    }, [snapshotKey, onSnapshotRegister]);
    // Right-click order waiting on the chart for ✓ (sent) or ✕ / Esc (dropped).
    const [draft, setDraft] = useState<IPaperDraft | null>(null);
    const handleDraftCancel = useCallback(() => setDraft(null), []);
    const handleDraftSend = useCallback(() => {
        if (!draft || !trade) {
            return;
        }
        const bars = shownBarsRef.current;
        const market = bars[bars.length - 1]?.close ?? draft.entry;
        trade.onOrder({
            instrument: draft.instrument, side: draft.side, type: pendingType(draft.side, draft.entry, market),
            qty: draft.qty, price: draft.entry, tp: draft.tp, sl: draft.sl,
        });
        setDraft(null);
    }, [draft, trade]);
    useEffect(() => {
        if (!draft) {
            return undefined;
        }
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (e.key === 'Escape' && !(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'))) {
                e.preventDefault();
                e.stopPropagation();
                setDraft(null);
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [draft]);
    const handleMenuOrder = useCallback((side: IPaperSide, type: IPaperOrderType, price: number) => {
        setTradeMenu(null);
        const d = bracketDistance(shownBarsRef.current);
        const s = side === 'buy' ? 1 : -1;
        const round = (v: number) => Number(v.toFixed(precision));
        const order = {
            instrumentId, side, type, qty: trade?.qtyFor(instrumentId) ?? 1, price, tp: round(price + 2 * d * s), sl: round(price - d * s),
        };
        if (readInstantOrders()) {
            trade?.onOrder({instrument: instrumentId, side, type, qty: order.qty, price, tp: order.tp, sl: order.sl});
        } else {
            const bars = shownBarsRef.current;
            setDraft({
                instrument: instrumentId, side, qty: order.qty, entry: price, tp: order.tp, sl: order.sl,
                time: bars[bars.length - 1]?.time ?? Date.now() / 1000,
            });
        }
    }, [trade, instrumentId, precision]);
    const handleMenuTicket = useCallback((side: IPaperSide, price: number) => {
        setTradeMenu(null);
        trade?.onTicket({instrument: instrumentId, side, price});
    }, [trade, instrumentId]);
    const formatMenuPrice = useCallback((price: number) => formatPrice(price, precision), [precision]);

    useEffect(() => {
        drawingsRef.current?.setLabels({
            amount: translate('draw_pos_amount'),
            pnl: translate('draw_pos_pnl'),
            openPnl: translate('draw_pos_open_pnl'),
            qty: translate('draw_pos_qty'),
            rr: translate('draw_pos_rr'),
            target: translate('draw_pos_target'),
            stop: translate('draw_pos_stop'),
            closedPnl: translate('draw_pos_closed_pnl'),
            text: translate('draw_text_placeholder'),
        });
    }, [translate]);

    // Background, grid and candle colours from the chart settings.
    const {appearance} = draw;
    const scaleMode = useStore('scaleMode');
    const chartType = useStore('chartType');

    // Cursor kinds: dot and arrow hide the crosshair lines; arrow also its axis labels (TradingView).
    useEffect(() => {
        const lines = draw.cursorMode === 'cross';
        const labels = draw.cursorMode !== 'arrow';
        chartRef.current?.applyOptions({crosshair: {
            vertLine: {visible: lines, labelVisible: labels},
            horzLine: {visible: lines, labelVisible: labels},
        }});
    }, [draw.cursorMode]);

    // Under the last price: time left until the forming bar closes (not in replay: no real clock there).
    useEffect(() => {
        const last = shownBars[shownBars.length - 1];
        const step = TF_SECONDS[tf];
        countdownRef.current?.set(!last || !step || replayOn || !appearance.countdown ? null : {
            price: last.close,
            closesAt: last.time + step,
            // line / area: the price label is blue there, so is this one
            color: chartType === 'line' || chartType === 'area' ? '#2962ff'
                : last.close >= last.open ? appearance.upColor : appearance.downColor,
            index: shownBars.length - 1,
        });
    }, [shownBars, tf, replayOn, appearance.upColor, appearance.downColor, appearance.countdown, chartType]);

    // TradingView's % / log buttons under the price axis; 'auto' fits the prices again.
    useEffect(() => {
        const mode = scaleMode === 'log' ? PriceScaleMode.Logarithmic
            : scaleMode === 'percent' ? PriceScaleMode.Percentage : PriceScaleMode.Normal;
        chartRef.current?.priceScale('right').applyOptions({mode});
    }, [scaleMode]);

    useEffect(() => {
        const handleAuto = () => chartRef.current?.priceScale('right').applyOptions({autoScale: true});
        window.addEventListener(AUTO_SCALE_EVENT, handleAuto);
        return () => window.removeEventListener(AUTO_SCALE_EVENT, handleAuto);
    }, []);
    useEffect(() => {
        const chart = chartRef.current;
        const series = seriesRef.current;
        if (!chart || !series) {
            return;
        }
        const custom = appearance.background !== 'default';
        const light = custom && luminance(appearance.background) > 0.6;
        // Colours still at their dark-theme defaults switch to light ones on a light background.
        const onLight = (color: string, dark: string, lightColor: string) => (light && color === dark ? lightColor : color);
        const gridColor = (color: string) => onLight(color, colors.chartGrid, 'rgba(42, 46, 57, 0.07)');
        drawingsRef.current?.setHandleFill(custom ? appearance.background : '#131722');
        const border = onLight(appearance.scaleLineColor, colors.border, 'rgba(42, 46, 57, 0.18)');
        const top = custom ? appearance.background : '#000000';
        chart.applyOptions({
            layout: {
                background: appearance.bgType === 'gradient'
                    ? {type: ColorType.VerticalGradient, topColor: top, bottomColor: appearance.background2}
                    : {type: ColorType.Solid, color: custom ? appearance.background : 'transparent'},
                textColor: onLight(appearance.scaleTextColor, colors.paneIcon, '#434651'),
                fontSize: appearance.scaleFontSize,
                attributionLogo: appearance.watermark,
            },
            grid: {
                vertLines: {visible: appearance.vertGrid, color: gridColor(appearance.vertGridColor)},
                horzLines: {visible: appearance.horzGrid, color: gridColor(appearance.horzGridColor)},
            },
            crosshair: {
                vertLine: {color: appearance.crosshairColor, style: appearance.crosshairStyle},
                horzLine: {color: appearance.crosshairColor, style: appearance.crosshairStyle},
            },
            rightPriceScale: {borderColor: border, scaleMargins: {top: appearance.marginTop / 100, bottom: appearance.marginBottom / 100}},
            timeScale: {borderColor: border},
        });
        // Candles / hollow candles: this series draws them. Other types: it turns invisible, the display series draws.
        const own = DisplaySeries.drawsItself(chartType);
        const none = 'rgba(0, 0, 0, 0)';
        const pick = (on: boolean, color: string) => (own && on ? color : none);
        const a = appearance;
        series.applyOptions({
            upColor: chartType === 'hollow' ? none : pick(a.showBody, a.upColor),
            downColor: pick(a.showBody, a.downColor),
            borderVisible: true,
            // Hollow candles are only their outline: it stays even with Borders off.
            borderUpColor: pick(a.showBorders || chartType === 'hollow', a.borderUpColor),
            borderDownColor: pick(a.showBorders || chartType === 'hollow', a.borderDownColor),
            wickVisible: true,
            wickUpColor: pick(a.showWick, a.wickUpColor),
            wickDownColor: pick(a.showWick, a.wickDownColor),
            lastValueVisible: own && a.lastPriceLabel,
            title: a.symbolLabel ? title : '',
            priceLineVisible: own && a.lastPriceLine,
        });
        displayRef.current?.setLastValue(a.lastPriceLabel, a.lastPriceLine);
        displayRef.current?.setType(chartType, {
            up: a.upColor, down: a.downColor,
            bodyUp: a.showBody ? a.upColor : none, bodyDown: a.showBody ? a.downColor : none,
            borderUp: a.showBorders ? a.borderUpColor : none, borderDown: a.showBorders ? a.borderDownColor : none,
            wickUp: a.showWick ? a.wickUpColor : none, wickDown: a.showWick ? a.wickDownColor : none,
        });
    }, [appearance, chartType, title]);

    // Settings window of one drawing, kept as it was when opened (Cancel goes back to it).
    const [settingsFor, setSettingsFor] = useState<IDrawing | null>(null);
    const drawingsListRef = useRef(draw.drawings);
    drawingsListRef.current = draw.drawings;
    const handleOpenSettings = useCallback(
        (id: string) => {
            setSettingsFor(drawingsListRef.current.find((d) => d.id === id) ?? null);
        },
        [],
    );
    const handleCloseSettings = useCallback(
        () => {
            setSettingsFor(null);
        },
        [],
    );
    const formatDrawingPrice = useCallback(
        (price: number) => mapperRef.current?.format(price) ?? String(price),
        [],
    );

    useEffect(() => {
        drawingsRef.current?.setTf(tf);
    }, [tf]);

    const {select: selectDrawing} = useDrawingInteraction({
        panelId: `${role}:${instrumentId}`,
        instrument: instrumentId,
        containerRef,
        chartRef,
        primitiveRef: drawingsRef,
        mapperRef,
        tool: draw.tool,
        magnet: draw.magnet,
        hideAll: draw.hideAll,
        cursorMode: draw.cursorMode,
        lockAll: draw.lockAll,
        stayInDrawing: draw.stayInDrawing,
        defaults: appearance,
        drawings: draw.drawings,
        upsert: draw.upsert,
        remove: draw.remove,
        undo: draw.undo,
        onToolDone: draw.onToolDone,
        onOpenSettings: handleOpenSettings,
    });
    selectDrawingRef.current = selectDrawing;
    // The right-clicked drawing's menu: settings, order, clone, lock, hide, remove.
    const menuDrawing = tradeMenu?.drawingId ? draw.drawings.find((d) => d.id === tradeMenu.drawingId) ?? null : null;
    const drawingMenu = menuDrawing
        ? {
            locked: menuDrawing.locked,
            canTrade: !!draw.onTrade && (menuDrawing.type === 'long' || menuDrawing.type === 'short'),
            onSettings: () => handleOpenSettings(menuDrawing.id),
            onTrade: () => draw.onTrade?.(menuDrawing),
            onClone: () => draw.upsert({...menuDrawing, id: newDrawingId(), locked: false,
                created: Math.floor(Date.now() / 1000)}),
            onLock: () => draw.upsert({...menuDrawing, locked: !menuDrawing.locked}),
            onHide: () => draw.upsert({...menuDrawing, hidden: true}),
            onRemove: () => draw.remove(menuDrawing.id),
        }
        : undefined;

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
        return registerSync(`${role}:${instrumentId}`, {
            chart, series, element, barAt, setHover,
            indexAt: (chartTime: number) => indexAtOrBefore(chartTimesRef.current, chartTime),
            timeAt: (index: number) => chartTimesRef.current[index] ?? null,
            lastIndex: () => chartTimesRef.current.length - 1,
        });
    }, [registerSync, role, instrumentId, barAt, setHover]);

    // Axis and crosshair labels: the bars are already shifted into the chosen zone, so format as UTC.
    // Second intervals show the seconds on the axis and the crosshair, as TradingView does.
    useEffect(() => {
        const locale = LOCALE_BY_LANG[lang] ?? 'en-GB';
        const seconds = isSecondsTf(tf);
        chartRef.current?.applyOptions({
            localization: {
                locale,
                timeFormatter: (time: Time) => formatTime(time as number, 'UTC', lang, true, seconds,
                    {hour12: appearance.hour12, weekday: appearance.weekdayLabels}),
            },
            timeScale: {
                secondsVisible: seconds,
                tickMarkFormatter: (time: Time, type: number) => tickMarkText(time as number, type, lang, appearance.hour12),
            },
        });
    }, [lang, tf, appearance.hour12, appearance.weekdayLabels]);

    // Another instrument / timeframe / replay start: the live (or replayed) bars of the previous one must go.
    useEffect(() => {
        const ghost = ghostRef.current;
        const chart = chartRef.current;
        if (ghost && chart && shownRef.current.length) {
            const shot = chart.takeScreenshot();
            ghost.width = shot.width;
            ghost.height = shot.height;
            ghost.getContext('2d')?.drawImage(shot, 0, 0);
            ghost.getAnimations().forEach((a) => a.cancel());
            delete ghost.dataset.fading;
            ghost.style.display = 'block';
        }
        liveRef.current = [];
        appliedRef.current = {key: '', count: 0};
        setLiveState('connecting');
    }, [instrumentId, tf, replayKey]);

    // The new symbol failed to load: no still of the old one may stay over the error.
    useEffect(() => {
        if (isError && ghostRef.current) {
            ghostRef.current.style.display = 'none';
        }
    }, [isError]);

    useEffect(() => {
        if (!picking) {
            setPickX(null);
            setPickDim(null);
        }
    }, [picking]);

    // Push bars to the chart. When older bars were prepended, keep the view where it was.
    useEffect(() => {
        const chart = chartRef.current;
        const series = seriesRef.current;
        if (!chart || !series) {
            return;
        }
        if (replayOn && (!firstPage || !replayPage0)) {
            return;   // replay: wait for both the history and the first frames (no future bar may flash)
        }
        if (isPreviousData) {
            return;   // never draw the old symbol's bars under the new name: wait, then show the new ones at once
        }
        const key = `${instrumentId}|${tf}|${timeZone}|${replayAnchor ?? ''}`;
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

        const priceFormat = {type: 'custom' as const, minMove: 1 / 10 ** precision, formatter: (p: number) => formatPrice(p, precision)};
        series.applyOptions({priceFormat});
        series.setData(points);
        markLastPrice(series, points[points.length - 1]);
        displayRef.current?.setPriceFormat(priceFormat);
        displayRef.current?.setData(points);
        chartTimesRef.current = points.map((p) => p.time);
        shownBarsRef.current = kept;

        if (points.length && before.length && before.key.split('|').slice(0, 2).join('|') !== key.split('|').slice(0, 2).join('|')) {
            // Another symbol / interval in the same chart: the new bars come in softly, the chart stays in place.
            containerRef.current?.animate([{opacity: 0}, {opacity: 1}], {duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'});
        }
        {
            // New bars (or none: no data) are drawn: the still of the old chart goes.
            const ghost = ghostRef.current;
            if (ghost && ghost.style.display === 'block' && !ghost.dataset.fading) {
                ghost.dataset.fading = '1';
                const fade = ghost.animate([{opacity: 1, filter: 'blur(0px)'}, {opacity: 0, filter: 'blur(3px)'}],
                    {duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards'});
                fade.onfinish = () => {
                    ghost.style.display = 'none';
                    delete ghost.dataset.fading;
                    fade.cancel();
                };
            }
        }
        if (points.length && (before.key !== key || before.length === 0)) {
            const pad = rightPadRef.current;
            timeScale.setVisibleLogicalRange({from: points.length - INITIAL_VISIBLE_BARS, to: points.length + pad});
        } else if (range && before.first !== null && points.length && points[0].time < before.first) {
            const added = indexAtOrBefore(chartTimesRef.current, before.first);
            timeScale.setVisibleLogicalRange({from: range.from + added, to: range.to + added});
        }
        shownRef.current = {key, first: points[0]?.time ?? null, length: points.length};
        setShownBars(kept);
        setShownFor(`${instrumentId}|${tf}`);
        setHoverIndex(null);
    }, [bars, timeZone, precision, instrumentId, tf, liveVersion, replayOn, firstPage, replayPage0, replayAnchor, isPreviousData]);

    // Live: open the stream once the newest stored bars are here; it fills what came after them.
    const historyLast = firstPage?.bars.length ? firstPage.bars[firstPage.bars.length - 1].time : null;
    const liveEnabled = hasLive && !!firstPage && !isError && !replayOn;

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

    // Live: only the newest bars are kept (older ones are stored). Replay: all of them, the history ends
    // where the replay started.
    const keepLive = (list: IBar[]) => (replayOnRef.current ? list : list.slice(-LIVE_KEEP));

    const handleLiveBars = useCallback(
        (incoming: IBar[]) => {
            liveRef.current = keepLive(mergeBars(liveRef.current, incoming));
            setLiveVersion((v) => v + 1);
        },
        [],
    );

    // One bar changed: update the candle in place (no full redraw on every tick).
    const handleLiveBar = useCallback(
        (bar: IBar) => {
            liveRef.current = keepLive(mergeBars(liveRef.current, [bar]));
            const series = seriesRef.current;
            if (!series) {
                return;
            }
            const time = toChartTime(bar.time, timeZoneRef.current);
            const point = {time, open: bar.open, high: bar.high, low: bar.low, close: bar.close};
            const times = chartTimesRef.current;
            const kept = shownBarsRef.current;
            const lastTime = times.length ? times[times.length - 1] : -Infinity;
            if (time >= lastTime) {
                displayRef.current?.update(point);
            }
            if (time >= lastTime) {
                markLastPrice(series, point);
            }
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

    // Replay: show this chart's frames up to the clock. A few steps update the candles in place;
    // a jump (or a new start) redraws everything.
    const replayCursor = replay?.cursor ?? null;
    useEffect(() => {
        if (replayCursor === null || !replayPage0) {
            return;
        }
        let full = false;
        if (appliedRef.current.key !== replayKey) {
            liveRef.current = replayPage0.base ? [frameToBar(replayPage0.base)] : [];
            appliedRef.current = {key: replayKey, count: 0};
            full = true;
        }
        let n = appliedRef.current.count;
        const start = n;
        while (n < replayFrames.length && replayFrames[n].t <= replayCursor) {
            n += 1;
        }
        appliedRef.current.count = n;
        const fresh = lastPerCandle(replayFrames.slice(start, n));
        if (full || fresh.length > REPLAY_BATCH) {
            liveRef.current = mergeBars(liveRef.current, fresh);
            setLiveVersion((v) => v + 1);
        } else {
            fresh.forEach(handleLiveBar);
        }
        if (moreFrames && !fetchingFrames && replayFrames.length - n < PREFETCH_FRAMES) {
            fetchMoreFrames();
        }
    }, [replayCursor, replayKey, replayPage0, replayFrames, handleLiveBar, moreFrames, fetchingFrames, fetchMoreFrames]);

    // Indicators for exactly the bars on the chart (main panel only). Replay: closed candles only,
    // so nothing is computed from minutes after the clock.
    const replayTo = useMemo(() => {
        if (replayCursor === null || !shownBars.length) {
            return null;
        }
        const last = shownBars[shownBars.length - 1];
        return last.complete ? Math.min(replayCursor, last.time + (TF_SECONDS[tf] ?? 60)) : last.time;
    }, [replayCursor, shownBars, tf]);
    const rawIndicatorParams = useMemo<IGetIndicatorsParams | null>(() => {
        if (!indicators || !shownBars.length || shownFor !== `${instrumentId}|${tf}`) {
            return null;
        }
        const to = replayTo ?? shownBars[shownBars.length - 1].time + (TF_SECONDS[tf] ?? 60);
        if (to <= shownBars[0].time) {
            return null;
        }
        return {
            instrument: instrumentId,
            tf,
            from: shownBars[0].time,
            to,
            modules: indicators.modules,
            partners: indicators.partners,
            sdTf: indicators.sdTf,
            ssmtMode: indicators.ssmtMode,
            settings: indicators.settings,
        };
    }, [indicators, shownBars, shownFor, instrumentId, tf, replayTo]);
    const indicatorParams = useThrottled(rawIndicatorParams, REPLAY_INDICATORS_MS, replayOn);
    const {data: overlayData, isFetching: overlaysLoading} = useGetIndicators(indicatorParams);
    // What TradingView shows at the last bar: objects not removed yet. keepPreviousData keeps the
    // last answer while a new one loads: never draw an answer meant for another instrument / timeframe.
    const overlays = useMemo(() => {
        if (!indicators?.modules.length || !overlayData
            || overlayData.instrument !== instrumentId || overlayData.tf !== tf) {
            return [];
        }
        return overlayData.objects.filter((o) => o.removedAt === null
            && (replayCursor === null || o.createdAt === null || o.createdAt <= replayCursor));
    }, [overlayData, indicators, instrumentId, tf, replayCursor]);

    // Replay: HTF groups below the chart's timeframe (e.g. 15m on 1H) play from their own frames.
    const subTfs = useMemo(() => {
        const style = indicators?.style;
        if (!replay || !style || !indicators?.modules.includes('sd')) {
            return [];
        }
        const chartSec = TF_SECONDS[tf] ?? 0;
        const wanted = [indicators.sdTf === 'chart' ? tf : indicators.sdTf,
            style.sdExtra1On ? style.sdExtra1Tf : '', style.sdExtra2On ? style.sdExtra2Tf : ''];
        return [...new Set(wanted.filter((g) => g && (TF_SECONDS[g] ?? Infinity) < chartSec))];
    }, [replay, indicators, tf]);
    const subBars1 = useSubTfBars(instrumentId, subTfs[0] ?? null, replay);
    const subBars2 = useSubTfBars(instrumentId, subTfs[1] ?? null, replay);

    // Everything the ported modules draw, in chart (zone-shifted) time.
    const shapes = useMemo(() => buildOverlays(overlays, timeZone, indicators?.style ?? DEFAULT_INDICATOR_PARAMS),
        [overlays, timeZone, indicators?.style]);
    notesRef.current = shapes.notes;
    useEffect(() => {
        markersRef.current?.setMarkers(shapes.markers);
        boxesRef.current?.setShapes(shapes.boxes, shapes.segments, chartTimesRef.current, TF_SECONDS[tf] ?? 60);
        const light = appearance.background !== 'default' && luminance(appearance.background) > 0.6;
        const style = indicators?.style ?? DEFAULT_INDICATOR_PARAMS;
        const sources = [{bars: shownBars, seconds: TF_SECONDS[tf] ?? 60},
            {bars: subBars1, seconds: TF_SECONDS[subTfs[0] ?? ''] ?? 0},
            {bars: subBars2, seconds: TF_SECONDS[subTfs[1] ?? ''] ?? 0}];
        boxesRef.current?.setHtf(withFormingHtf(shapes.htf, sources, (t) => htfTimeLabel(t, timeZone)), {
            up: style.sdBullCandle || appearance.upColor, down: style.sdBearCandle || appearance.downColor,
            text: light ? '#434651' : colors.textMuted, dotBull: style.sdBullDot, dotBear: style.sdBearDot,
            tp: style.sdTpColor, halfWidth: style.sdCandleWidth / 2,
        });
    }, [shapes, tf, shownBars, appearance, indicators?.style, timeZone, subBars1, subBars2, subTfs]);

    // hoverIndex can briefly point into the previous data set (timeframe switch): fall back to the last bar.
    const shown = shownBars;
    const lightBg = appearance.background !== 'default' && luminance(appearance.background) > 0.6;
    const legendIndex = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < shown.length ? hoverIndex : shown.length - 1;
    const legendBar = shown[legendIndex] ?? null;
    const legendPrev = shown[legendIndex - 1]?.close ?? null;

    // Built-in indicators (TradingView's list): series follow the store, values follow the bars.
    const dispatch = useDispatch();
    const legendClasses = useIndicatorLegendStyles();
    const technicals = useStore('technicals');
    // Symbols the comparing indicators (Correlation, Ratio, Spread) need, fetched at this timeframe
    // (not this chart's own: a symbol against itself says nothing, the line stays empty there).
    const compareSymbols = useMemo(() => Array.from(new Set(technicals.flatMap((t) => (
        TECHNICAL_BY_ID.get(t.type)?.inputs.some((i) => i.type === 'symbol') && t.inputs.symbol ? [String(t.inputs.symbol)] : []
    )))).filter((sym) => sym !== instrumentId), [technicals, instrumentId]);
    const compareQueries = useGetCompareCandles(compareSymbols, tf, replayAnchor);
    const compareStamp = compareQueries.map((q) => q.dataUpdatedAt).join('|');
    const compareBars = useMemo(() => new Map(compareSymbols.map((sym, i) => [sym, compareQueries[i]?.data?.bars ?? []])),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [compareSymbols, compareStamp]);
    const techViews = useTechnicals(chartRef, technicals, shownBars, chartTimesRef.current, precision, compareBars);
    const paneCount = techViews.filter((v) => v.pane > 0).length;
    // Where each pane starts (its legend goes at its top left); panes can be resized, so it is re-read.
    const [paneTops, setPaneTops] = useState<number[]>([]);
    useEffect(() => {
        if (!paneCount) {
            setPaneTops([]);
            return undefined;
        }
        const measure = () => {
            const chart = chartRef.current;
            const el = containerRef.current;
            if (!chart || !el) {
                return;
            }
            const top = el.getBoundingClientRect().top;
            const tops = chart.panes().map((p) => {
                const node = p.getHTMLElement();
                return node ? node.getBoundingClientRect().top - top + el.offsetTop : 0;
            });
            setPaneTops((prev) => (prev.length === tops.length && prev.every((t, i) => Math.abs(t - tops[i]) < 1) ? prev : tops));
        };
        measure();
        const timer = window.setInterval(measure, 500);
        return () => window.clearInterval(timer);
    }, [paneCount]);

    const techValues = (v: ITechnicalView, i: number): ILegendValue[] => v.def.plots.flatMap((plot) => {
        const style = v.item.styles[plot.key];
        const x = v.computed?.values[plot.key]?.[i];
        if ((style && !style.visible) || x === null || x === undefined || !Number.isFinite(x)) {
            return [];
        }
        const digits = v.def.placement === 'overlay' ? precision : v.def.precision ?? precision;
        const text = v.def.placement === 'volume' ? compact.format(x) : x.toFixed(digits);
        return [{text, color: v.computed?.colors?.[plot.key]?.[i] ?? style?.color ?? plot.color}];
    });
    const techRow = (v: ITechnicalView) => (
        <LegendRowComponent key={v.item.id} title={technicalTitle(v.def, v.item.inputs)} values={techValues(v, legendIndex)}
                            hidden={v.item.hidden}
                            onToggle={() => dispatch(updateTechnical({...v.item, hidden: !v.item.hidden}))}
                            onSettings={() => onTechnicalSettings?.(v.item.id)}
                            onRemove={() => dispatch(removeTechnical(v.item.id))}/>
    );
    const legendRows = [
        ...(indicators && indicatorLegend ? [<span key='zen'>{indicatorLegend}</span>] : []),
        ...techViews.filter((v) => v.pane === 0).map(techRow),
    ];

    const handleSellTicket = useCallback(() => trade?.onTicket({instrument: instrumentId, side: 'sell', type: 'market'}),
        [trade, instrumentId]);
    const handleBuyTicket = useCallback(() => trade?.onTicket({instrument: instrumentId, side: 'buy', type: 'market'}),
        [trade, instrumentId]);
    const legendShow = useMemo(() => ({
        title: appearance.legendTitle, ohlc: appearance.legendOhlc, change: appearance.legendChange,
        volume: appearance.legendVolume, indicators: appearance.legendIndicators,
    }), [appearance.legendTitle, appearance.legendOhlc, appearance.legendChange, appearance.legendVolume, appearance.legendIndicators]);
    const sourceLabel = source
        ? translate(source.native ? 'source_native' : 'source_resampled', {tf: source.tf, source: sourceName})
        : null;
    const showNoData = !isError && !!firstPage?.noData && !shownBars.length;
    const showLoader = isLoading && !bars.length;

    return (
        <section
            className={classes.panel}
            aria-label={`${title} ${tf}`}
            onPointerDownCapture={draw.onFocus}
            onMouseMove={handleNavHover}
            onMouseLeave={handleNavLeave}
        >
            <div className={classNames(classes.body, {[classes.bodyLight]: lightBg})}>
                <OhlcLegendComponent bar={legendBar} previousClose={legendPrev} precision={precision} show={legendShow} actions={trade && appearance.buySellButtons ? (
                    <BuySellComponent price={shownBars.length ? shownBars[shownBars.length - 1].close : null} precision={precision}
                                      disabled={trade.disabled} onSell={handleSellTicket} onBuy={handleBuyTicket}
                                      onHide={trade.onHideButtons} onSettings={trade.onTradingSettings}/>
                ) : null} extra={(
                    <IndicatorLegendComponent count={legendRows.length}>{legendRows}</IndicatorLegendComponent>
                )} head={(
                    <>
                        <button type='button' className={classes.symbolButton} onClick={onSymbolClick} disabled={!onSymbolClick}
                                aria-label={`${translate('symbol_search')}: ${title}`} title={translate('symbol_search')}>
                            <SymbolLogo id={instrumentId} size={18}/>
                            <b className={classes.title}>{title}</b>
                        </button>
                        <span>· {tfLabel(tf)}</span>
                        {sourceName ? <span title={sourceLabel ?? undefined}>· {sourceName}</span> : null}
                        {replay
                            ? <span className={classes.replay} title={translate('replay_badge_hint')}>{translate('replay_badge')}</span>
                            : null}
                        {liveEnabled
                            ? (
                                <span className={classNames(classes.dot, classes[`dot_${liveState}`])} role='img'
                                      title={translate(`live_${liveState}_hint`)} aria-label={translate(`live_${liveState}`)}/>
                            )
                            : null}
                    </>
                )}/>
                <div ref={containerRef} className={classNames(classes.canvas, {[classes.picking]: picking})}
                     onContextMenu={handleContextMenu}/>
                <canvas ref={ghostRef} className={classNames(classes.ghost, {[classes.ghostWaiting]: isPreviousData})} aria-hidden='true'/>
                {appearance.navButtons === 'hidden' ? null : (
                    <ChartNavComponent chart={chartRef.current} visible={appearance.navButtons === 'always' || navShown} onReset={handleResetView}/>
                )}
                {techViews.filter((v) => v.pane > 0 && paneTops[v.pane] !== undefined).map((v) => (
                    <div key={v.item.id} className={legendClasses.pane} style={{top: paneTops[v.pane] + 4}}>{techRow(v)}</div>
                ))}
                {paper && appearance.positionsOrders ? <PaperOverlayComponent paper={paper} geometry={overlayGeometry} onQty={trade?.onQty} draft={draft}
                                                 onDraftChange={setDraft} onDraftSend={handleDraftSend}
                                                 onDraftCancel={handleDraftCancel}/> : null}
                {tradeMenu
                    ? (
                        <ChartMenuComponent
                            state={tradeMenu}
                            symbol={instrumentId.replace('_', '')}
                            format={formatMenuPrice}
                            trade={trade
                                ? {qty: trade.qtyFor(instrumentId), disabled: trade.disabled, onOrder: handleMenuOrder, onTicket: handleMenuTicket}
                                : undefined}
                            drawings={draw.drawings.length}
                            drawing={drawingMenu}
                            onReset={handleResetView}
                            onRemoveDrawings={handleRemoveDrawings}
                            indicator={tradeMenu.indicator && onIndicatorSettings
                                ? {
                                    name: 'ZEN', favorite: !!indicatorFavorite, onSettings: onIndicatorSettings,
                                    onFavorite: onIndicatorFavorite, onRefresh: onIndicatorRefresh,
                                    onHide: onIndicatorHide, onRemove: onIndicatorRemove,
                                }
                                : undefined}
                            onChartSettings={onChartSettings}
                            onClose={handleCloseMenu}
                        />
                    )
                    : null}
                {picking && pickDim
                    ? (
                        <div className={classNames(classes.pickDim, {[classes.pickDimLight]: lightBg})}
                             style={{left: pickDim.left, width: pickDim.width, top: containerRef.current?.offsetTop ?? 0,
                                 height: containerRef.current?.offsetHeight ?? 0}}/>
                    )
                    : null}
                {picking && pickX !== null
                    ? (
                        <div className={classes.pickLine}
                             style={{left: pickX, top: containerRef.current?.offsetTop ?? 0,
                                 height: containerRef.current?.offsetHeight ?? 0}}/>
                    )
                    : null}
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
                {settingsFor
                    ? <DrawingSettingsComponent key={settingsFor.id} drawing={settingsFor} timeZone={timeZone}
                                                defaults={appearance} format={formatDrawingPrice} onPreview={draw.preview}
                                                onApply={draw.commitEdit} onClose={handleCloseSettings}/>
                    : null}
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
