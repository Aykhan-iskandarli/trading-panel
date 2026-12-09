import {
    CSSProperties,
    KeyboardEvent as ReactKeyboardEvent,
    MouseEvent as ReactMouseEvent,
    PointerEvent as ReactPointerEvent,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {useQueryClient} from 'react-query';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {useSearchParams} from 'react-router-dom';
import {useStore} from 'store/store.config';
import {
    setAppearance,
    setInstrument,
    setMagnet,
    setPartner,
    setFullscreen,
    setIndicatorParams,
    setIndicatorBase,
    toggleFavorite,
    setPartner2,
    setPartner3,
    setSdTf,
    setSplitSizes,
    setSsmtMode,
    setSyncCharts,
    setTimeframe,
    setTimeZone,
    toggleModule,
    addTechnical, removeTechnical, setZenOnChart, toggleIndicatorFavorite, updateTechnical,
} from 'store/store.reducer';
import {IIndicatorModuleKey, ITechnical, ITimeZone} from 'store/store';
import LoaderComponent from 'core/shared/loader/loader.component';
import useLocalization from 'assets/lang';
import {useGetIndicatorSource, useGetInstruments, useGetQuotes} from './actions/chart.query';
import {useGetPaperAccount} from './actions/paper.query';
import {useRefreshIndicatorSource} from './actions/chart.mutation';
import {useFeature, useIsVip} from 'core/auth/auth.query';
import {usePaperAction, usePaperReplayClock} from './actions/paper.mutation';
import {IPaperAccountName, IPaperSide, PaperOrderModel, PaperPositionModel} from './models/paper-account.model';
import {IPanelPaper} from './components/paper-overlay/paper-overlay';
import {drawingPosition, positionStats} from './helpers/drawings/tools';
import {fmtQty, readPaperQty, savePaperQty, symbolName} from './helpers/paper';
import {composeSnapshot, cropRegion, deliverSnapshot, IPanelSnapshot, IRect, ISnapshotAction} from './helpers/snapshot';
import SnipOverlayComponent from './components/snip-overlay/snip-overlay.component';
import OnboardingTourComponent from './components/onboarding-tour/onboarding-tour.component';
import {readTourDone, saveTourDone} from './helpers/tour';
import colors from 'assets/styles/abstracts/color';
import {formatTime} from 'core/helpers/time-zone';
import {errorToast, successToast} from 'core/shared/toast/toast';
import PaperPanelComponent from './components/paper-panel/paper-panel.component';
import OrderTicketComponent from './components/order-ticket/order-ticket.component';
import {IChartSyncTarget, IRegisterSync, useChartSync} from './helpers/chart-sync';
import {gridColumns, moveDivider, sizesFor, SPLITTER_PX} from './helpers/split';
import {useDrawings} from './helpers/drawings/use-drawings';
import {useReplay} from './helpers/use-replay';
import ReplayBarComponent from './components/replay-bar/replay-bar.component';
import {ICursorMode, IChartAppearance, IDrawing, IDrawingTool} from './helpers/drawings/drawings';
import {IPanelTrade} from './components/chart-panel/chart-panel';
import DrawingToolbarComponent from './components/drawing-toolbar/drawing-toolbar.component';
import WatchlistComponent from './components/watchlist/watchlist.component';
import ChartSettingsComponent, {ITab as ISettingsTab} from './components/chart-settings/chart-settings.component';
import {IPanelDrawings} from './components/chart-panel/chart-panel';
import ChartToolbarComponent from './components/chart-toolbar/chart-toolbar.component';
import ChartFooterComponent, {RANGE_SECONDS} from './components/chart-footer/chart-footer.component';
import {IChartRange} from './components/chart-footer/chart-footer';
import MobileToolbarComponent from './components/mobile-toolbar/mobile-toolbar.component';
import {useIsMobile} from 'core/helpers/use-media';
import IndicatorSettingsComponent from './components/indicator-settings/indicator-settings.component';
import SymbolSearchComponent from './components/symbol-search/symbol-search.component';
import IntervalDialogComponent from './components/interval-dialog/interval-dialog.component';
import {mergeIndicatorParams, toBackendSettings} from './helpers/indicator-params';
import ChartPanelComponent from './components/chart-panel/chart-panel.component';
import PartnerModel from './models/partner.model';
import ZenLegendRowComponent, {ZEN_MODULES} from './components/indicator-legend/zen-legend-row.component';
import IndicatorsDialogComponent from './components/indicators-dialog/indicators-dialog.component';
import TechnicalSettingsComponent from './components/technical-settings/technical-settings.component';
import {defaultInputs, TECHNICAL_BY_ID} from './helpers/technicals/catalog';
import PanelStateComponent from './components/panel-state/panel-state.component';
import {useChartStyles} from './chart.style';
import {IBackendSettings, IIndicatorParams, IIndicatorSettings, IPane, IPaneRole, IPaperBracket, IPaperOrderEdit, IPaperOrderRequest, IPaperTicket} from './chart';

// Shown in the chart header next to the timeframe ("Binance H1").
const HIDDEN_MODULES_KEY = 'zen.hiddenModules';   // the modules the legend's eye switched off
const CURSOR_KEY = 'zen.cursorMode';
const LOCK_KEY = 'zen.lockDrawings';
const STAY_KEY = 'zen.stayInDrawing';
const SOURCE_NAMES: Record<string, string> = {oanda: 'OANDA', binance: 'Binance', databento: 'CME'};

interface IClockPush {
    t: number;
    start: boolean;
}


function ChartComponent() {

    const classes = useChartStyles();
    const dispatch = useDispatch();
    const instrumentId = useStore('instrument');
    const timeframe = useStore('timeframe');
    const partnerId = useStore('partner');
    const timeZone = useStore('timeZone');
    const lang = useStore('lang');
    const syncCharts = useStore('syncCharts');
    const modules = useStore('modules');
    const sdTf = useStore('sdTf');
    const ssmtMode = useStore('ssmtMode');
    const magnet = useStore('magnet');
    const appearance = useStore('appearance');
    const indicatorParams = useStore('indicatorParams');
    const indicatorBase = useStore('indicatorBase');
    const partner2Id = useStore('partner2');
    const partner3Id = useStore('partner3');
    const splitSizes = useStore('splitSizes');
    const favorites = useStore('favorites');
    const fullscreen = useStore('fullscreen');
    // Full screen: the compact bar shows for a moment, then only while the pointer is near the top.
    const [barShown, setBarShown] = useState(false);
    const barTimerRef = useRef<number | null>(null);
    const translate = useLocalization();
    const gridRef = useRef<HTMLDivElement>(null);
    // While a divider is dragged the widths live here; the store gets them once, on release.
    const [dragSizes, setDragSizes] = useState<number[] | null>(null);
    const [tool, setTool] = useState<IDrawingTool>('cursor');
    const [hideAll, setHideAll] = useState(false);
    // TradingView's cursor kind, 'Lock all drawings' and 'Stay in drawing mode' (kept in this browser).
    const [cursorMode, setCursorMode] = useState<ICursorMode>(() => (localStorage.getItem(CURSOR_KEY) as ICursorMode) || 'cross');
    const [lockAll, setLockAll] = useState(() => localStorage.getItem(LOCK_KEY) === '1');
    const [stayInDrawing, setStayInDrawing] = useState(() => localStorage.getItem(STAY_KEY) === '1');
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [settingsTab, setSettingsTab] = useState<ISettingsTab | undefined>(undefined);
    const [indSettingsOpen, setIndSettingsOpen] = useState(false);
    const [symbolOpen, setSymbolOpen] = useState(false);
    const watchlistOpen = useStore('watchlistOpen');
    const {data: quotes} = useGetQuotes(symbolOpen || watchlistOpen);
    // Which chart the toolbar's undo goes to: the one touched last.
    const focusedRef = useRef<IPaneRole>('main');

    const {data: catalog, isLoading, isError, refetch} = useGetInstruments();
    const registerSync = useChartSync(syncCharts && !!partnerId);
    // Every chart on screen, for the range buttons under the charts (they act on all of them).
    const chartsRef = useRef(new Map<string, IChartSyncTarget>());
    const registerChart = useCallback<IRegisterSync>((key, target) => {
        chartsRef.current.set(key, target);
        const off = registerSync(key, target);
        return () => {
            chartsRef.current.delete(key);
            off();
        };
    }, [registerSync]);

    const handleRange = useCallback((range: IChartRange) => {
        chartsRef.current.forEach((t) => {
            const last = t.lastIndex();
            const lastTime = last < 0 ? null : t.timeAt(last);
            if (lastTime === null) {
                return;
            }
            const scale = t.chart.timeScale();
            if (range === 'all') {
                scale.fitContent();
                return;
            }
            const from = range === 'ytd'
                ? Date.UTC(new Date(lastTime * 1000).getUTCFullYear(), 0, 1) / 1000
                : lastTime - RANGE_SECONDS[range];
            scale.setVisibleLogicalRange({from: Math.max(0, t.indexAt(from)), to: last + 3});
        });
    }, []);

    // Footer 'Go to': the chosen day in the middle of each chart, the zoom kept.
    const handleGoTo = useCallback((chartTime: number) => {
        chartsRef.current.forEach((t) => {
            const scale = t.chart.timeScale();
            const range = scale.getVisibleLogicalRange();
            const half = range ? (range.to - range.from) / 2 : 80;
            const at = Math.max(0, t.indexAt(chartTime));
            scale.setVisibleLogicalRange({from: at - half, to: at + half});
        });
    }, []);

    const mains = useMemo(() => catalog?.instruments.filter((i) => i.isMain) ?? [], [catalog]);
    // What a 2nd / 3rd chart can show: every symbol with data (partners included), not the main one.
    const paneSymbols = useMemo(
        () => catalog?.instruments.filter((i) => i.id && i.id !== instrumentId) ?? [],
        [catalog, instrumentId],
    );
    const instrument = useMemo(
        () => mains.find((i) => i.id === instrumentId) ?? mains[0] ?? null,
        [mains, instrumentId],
    );
    // The 2nd / 3rd chart: one of the main symbol's SMT partners (VIP) or any symbol typed in.
    const paneOf = useCallback((id: string | null, taken: (string | null)[]): PartnerModel | null => {
        if (!id || taken.includes(id)) {
            return null;
        }
        const listed = instrument?.partners.find((p) => p.instrument === id);
        if (listed) {
            return listed;
        }
        const any = catalog?.instruments.find((i) => i.id === id);
        return any ? new PartnerModel({instrument: id, name: any.label ?? id}) : null;
    }, [instrument, catalog]);
    const partner = useMemo(
        () => paneOf(partnerId, [instrument?.id ?? null]),
        [paneOf, partnerId, instrument],
    );
    const partner2 = useMemo(
        () => (partner ? paneOf(partner2Id, [instrument?.id ?? null, partner.instrument]) : null),
        [paneOf, partner, partner2Id, instrument],
    );
    const partner3 = useMemo(
        () => (partner && partner2 ? paneOf(partner3Id, [instrument?.id ?? null, partner.instrument, partner2.instrument]) : null),
        [paneOf, partner, partner2, partner3Id, instrument],
    );
    const paneCount = 1 + (partner ? 1 : 0) + (partner2 ? 1 : 0) + (partner3 ? 1 : 0);
    const sizes = dragSizes ?? sizesFor(splitSizes, paneCount);

    const rp = useReplay(instrument?.id ?? null, timeframe);
    const replayActive = !!rp.replay || rp.picking;
    const [searchParams, setSearchParams] = useSearchParams();

    // ---- Paper trading: the live demo account, or the replay one while a replay is on ----
    // Members see the demo account and the replay only if an admin opened them (admins: always).
    const paperOn = useFeature('paper');
    const replayOn = useFeature('replay');
    // Phone: one chart under a compact bar; partners, drawing tools and the paper panel stay on the desktop.
    const mobile = useIsMobile();
    // Phone: a second chart under the main one (its own switch: the desktop partner choice is kept as is).
    const [mobileSplit, setMobileSplit] = useState(() => localStorage.getItem('zen.mobileSplit') === '1');
    const paperAccount: IPaperAccountName = replayActive ? 'replay' : 'live';
    const {data: paper} = useGetPaperAccount(paperAccount, paperOn);
    const paperWaiting = paperAccount === 'replay' && !rp.replay;
    const [ticket, setTicket] = useState<IPaperTicket | null>(null);
    const [ticketKey, setTicketKey] = useState(0);
    const openTicket = useCallback((next: IPaperTicket) => {
        setTicket(next);
        setTicketKey((k) => k + 1);
    }, []);
    const handleCloseTicket = useCallback(() => setTicket(null), []);
    const handlePaperOrder = useCallback((side: IPaperSide) => {
        if (instrument?.id) {
            openTicket({instrument: instrument.id, side, type: 'market'});
        }
    }, [instrument, openTicket]);
    // Long / short drawing: its entry, stop and target; qty from the drawing's risk settings.
    const handleTrade = useCallback((d: IDrawing) => {
        const [entry, stop, target] = d.points;
        if (!entry || !stop || !target) {
            return;
        }
        const st = positionStats(d.type === 'long', entry.price, stop.price, target.price, drawingPosition(d), null);
        openTicket({
            instrument: d.instrument,
            side: d.type === 'long' ? 'buy' : 'sell',
            price: entry.price,
            sl: stop.price,
            tp: target.price,
            qty: st.qty > 0 ? Math.max(0.01, Number(st.qty.toFixed(2))) : null,
        });
    }, [openTicket]);
    // Right click on a chart: limit / stop at once (last size), or the ticket at that price.
    const [qtyVersion, setQtyVersion] = useState(0);
    const handlePlaced = useCallback((instrumentId: string, qty: number) => {
        savePaperQty(instrumentId, qty);
        setQtyVersion((v) => v + 1);
    }, []);
    const qtyFor = useCallback(
        (instrumentId: string) => readPaperQty(instrumentId, paper?.lotSize(instrumentId) ?? 1),
        [paper, qtyVersion],   // eslint-disable-line react-hooks/exhaustive-deps
    );
    const {mutate: placePaper, mutateAsync: paperAsync} = usePaperAction(paperAccount);
    const handleQuickOrder = useCallback((order: IPaperOrderRequest) => {
        placePaper({kind: 'order', order}, {
            onSuccess: () => successToast(translate('paper_placed', {
                side: translate(order.side === 'buy' ? 'paper_buy' : 'paper_sell'),
                type: translate(`paper_type_${order.type}`),
                qty: fmtQty(order.qty),
                price: order.price ?? '',
            })),
        });
    }, [placePaper, translate]);
    // BUY / SELL right-click: hide them (Settings › Trading brings them back) or open that section.
    const handleHideBuySell = useCallback(
        () => dispatch(setAppearance({...appearance, buySellButtons: false})),
        [dispatch, appearance],
    );
    const handleTradingSettings = useCallback(() => {
        setSettingsTab('trading');
        setSettingsOpen(true);
    }, []);
    const paneTrade = useMemo<IPanelTrade>(() => ({
        qtyFor,
        onQty: handlePlaced,
        disabled: paperWaiting,
        onOrder: handleQuickOrder,
        onTicket: openTicket,
        onHideButtons: handleHideBuySell,
        onTradingSettings: handleTradingSettings,
    }), [qtyFor, handlePlaced, paperWaiting, handleQuickOrder, openTicket, handleHideBuySell, handleTradingSettings]);
    // The order / position lines on each chart: drag, cancel, close, more contracts.
    const paperHandlers = useMemo(() => {
        const settle = (p: Promise<unknown>) => p.then(() => undefined, () => undefined);   // errors are toasted
        return {
            onOrderEdit: (o: PaperOrderModel, edit: IPaperOrderEdit) => settle(paperAsync({kind: 'editOrder', id: o.id, edit})),
            onPositionEdit: (p: PaperPositionModel, bracket: IPaperBracket) =>
                settle(paperAsync({kind: 'editPosition', id: p.id, bracket})),
            onCancel: (id: string) => settle(paperAsync({kind: 'cancelOrder', id})),
            onClose: (id: string) => settle(paperAsync({kind: 'close', id})),
            onAdd: (p: PaperPositionModel) => openTicket({instrument: p.instrument, side: p.side, type: 'market', tp: p.tp, sl: p.sl}),
        };
    }, [paperAsync, openTicket]);
    const paperFor = useMemo(() => {
        const cache = new Map<string, IPanelPaper>();
        return (instrumentId: string): IPanelPaper => {
            let hit = cache.get(instrumentId);
            if (!hit) {
                hit = {
                    orders: paper?.orders.filter((o) => o.instrument === instrumentId) ?? [],
                    positions: paper?.positions.filter((p) => p.instrument === instrumentId) ?? [],
                    lotSize: paper?.lotSize(instrumentId) ?? 1,
                    balance: paper?.balance ?? 0,
                    disabled: paperWaiting,
                    ...paperHandlers,
                };
                cache.set(instrumentId, hit);
            }
            return hit;
        };
    }, [paper, paperWaiting, paperHandlers]);

    // The replay account follows the replay clock; a new start (or a jump back) begins a new session.
    const replayClock = usePaperReplayClock();
    const [replaySession, setReplaySession] = useState(0);
    const newSessionRef = useRef(true);
    const clockPendingRef = useRef<IClockPush | null>(null);
    const clockBusyRef = useRef(false);
    const flushClockRef = useRef<() => void>(() => undefined);
    flushClockRef.current = () => {
        const next = clockPendingRef.current;
        if (clockBusyRef.current || !next) {
            return;
        }
        clockPendingRef.current = null;
        clockBusyRef.current = true;
        replayClock.mutate(next, {
            onSettled: () => {
                clockBusyRef.current = false;
                flushClockRef.current();
            },
        });
    };
    const handleReplayStart = useCallback((t: number) => {
        newSessionRef.current = true;
        setReplaySession((s) => s + 1);
        rp.start(t);
    }, [rp]);
    const replayCursor = rp.replay?.cursor ?? null;
    useEffect(() => {
        if (replayCursor === null) {
            return;
        }
        const start = newSessionRef.current;
        newSessionRef.current = false;
        // Several clock moves while one request runs: only the newest is sent (a pending start is kept).
        clockPendingRef.current = {t: replayCursor, start: start || !!clockPendingRef.current?.start};
        flushClockRef.current();
    }, [replayCursor, replaySession]);

    const handleStartPicking = useCallback(() => {
        setTool('cursor');
        rp.startPicking();
    }, [rp]);

    const handleReplayToggle = useCallback(
        () => (replayActive ? rp.exit() : handleStartPicking()),
        [replayActive, rp, handleStartPicking],
    );

    // The dock's Replay button opens the chart with ?replay=1: start by choosing the moment.
    useEffect(() => {
        if (searchParams.get('replay') === '1' && instrument && replayOn) {
            handleStartPicking();
            setSearchParams({}, {replace: true});
        }
    }, [searchParams, instrument, handleStartPicking, setSearchParams, replayOn]);

    // A random moment of the synced M1 history (a month in, two days before its end): practice blind.
    const handleRandom = useCallback(() => {
        const m1 = instrument?.series.find((x) => x.tf === 'M1');
        if (!m1?.first || !m1.last) {
            return;
        }
        const lo = m1.first + 30 * 86400;
        const hi = m1.last - 2 * 86400;
        if (hi <= lo) {
            return;
        }
        const t = lo + Math.random() * (hi - lo);
        handleReplayStart(Math.floor(t / 3600) * 3600);
    }, [instrument, handleReplayStart]);

    // Shift+Right one step, Shift+Down play / pause (as on TradingView).
    useEffect(() => {
        if (!rp.replay) {
            return undefined;
        }
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (!e.shiftKey || e.ctrlKey || e.altKey || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'))) {
                return;
            }
            if (e.key === 'ArrowRight') {
                e.preventDefault();
                rp.step();
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                rp.togglePlay();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [rp]);

    const mainDrawings = useDrawings(instrument?.id ?? '');
    const partnerDrawings = useDrawings(partner?.instrument ?? '');
    const partner2Drawings = useDrawings(partner2?.instrument ?? '');
    const partner3Drawings = useDrawings(partner3?.instrument ?? '');

    const handleToolDone = useCallback(() => setTool('cursor'), []);
    const handleMagnetToggle = useCallback(() => dispatch(setMagnet(!magnet)), [dispatch, magnet]);
    const handleHideAllToggle = useCallback(() => setHideAll((v) => !v), []);
    const handleCursorMode = useCallback((mode: ICursorMode) => {
        localStorage.setItem(CURSOR_KEY, mode);
        setCursorMode(mode);
        setTool('cursor');
    }, []);
    const handleLockAllToggle = useCallback(() => setLockAll((v) => {
        localStorage.setItem(LOCK_KEY, v ? '0' : '1');
        return !v;
    }), []);
    const handleStayToggle = useCallback(() => setStayInDrawing((v) => {
        localStorage.setItem(STAY_KEY, v ? '0' : '1');
        return !v;
    }), []);
    const handleOpenSettings = useCallback(() => {
        setSettingsTab(undefined);
        setSettingsOpen(true);
    }, []);
    const handleCloseSettings = useCallback(() => setSettingsOpen(false), []);
    const handleOpenIndSettings = useCallback(() => setIndSettingsOpen(true), []);
    const [indTab, setIndTab] = useState('sd');
    const [symbolTyped, setSymbolTyped] = useState('');
    // Which chart the symbol search changes: the main one, or the 2nd / 3rd (TradingView: the
    // legend's symbol of that chart, or typing while it is the active one).
    const [symbolTarget, setSymbolTarget] = useState<IPaneRole>('main');
    const openSymbolsFor = useCallback((role: IPaneRole) => {
        setSymbolTarget(role);
        setSymbolTyped('');
        setSymbolOpen(true);
    }, []);
    const handleOpenSymbols = useCallback(() => openSymbolsFor('main'), [openSymbolsFor]);
    const handleOpenPartnerSymbols = useCallback(() => openSymbolsFor('partner'), [openSymbolsFor]);
    const handleOpenPartner2Symbols = useCallback(() => openSymbolsFor('partner2'), [openSymbolsFor]);
    const handleOpenPartner3Symbols = useCallback(() => openSymbolsFor('partner3'), [openSymbolsFor]);
    const symbolOpeners = useMemo<Record<IPaneRole, () => void>>(() => ({
        main: handleOpenSymbols, partner: handleOpenPartnerSymbols, partner2: handleOpenPartner2Symbols,
        partner3: handleOpenPartner3Symbols,
    }), [handleOpenSymbols, handleOpenPartnerSymbols, handleOpenPartner2Symbols, handleOpenPartner3Symbols]);
    const handleCloseSymbols = useCallback(() => setSymbolOpen(false), []);
    // TradingView: typing on the chart. A digit opens "Change interval", a letter the symbol search.
    const [intervalTyped, setIntervalTyped] = useState<string | null>(null);
    const handleCloseInterval = useCallback(() => setIntervalTyped(null), []);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.defaultPrevented
                || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable))
                || (e.shiftKey && e.code === 'KeyF')) {
                return;
            }
            // Not over an open window (settings, dialogs): the keys belong to it.
            const windowOpen = Array.from(document.querySelectorAll<HTMLElement>('.ant-modal-wrap'))
                .some((w) => getComputedStyle(w).display !== 'none');
            if (windowOpen) {
                return;
            }
            if (/^[0-9]$/.test(e.key)) {
                e.preventDefault();
                setIntervalTyped(e.key);
            } else if (/^[a-zA-Z]$/.test(e.key)) {
                e.preventDefault();
                setSymbolTarget(focusedRef.current);
                setSymbolTyped(e.key.toUpperCase());
                setSymbolOpen(true);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    const handleToggleFavorite = useCallback((id: string) => dispatch(toggleFavorite(id)), [dispatch]);
    const handleCloseIndSettings = useCallback(() => setIndSettingsOpen(false), []);
    const handleIndicatorParams = useCallback(
        (next: IIndicatorParams) => dispatch(setIndicatorParams(next)),
        [dispatch],
    );
    const handleResetIndicatorParams = useCallback(
        () => {
            dispatch(setIndicatorParams(indicatorBase.params));
            dispatch(setSdTf(indicatorBase.sdTf));
            dispatch(setSsmtMode(indicatorBase.ssmtMode));
        },
        [dispatch, indicatorBase],
    );
    // The ZEN version published in Jarvis: its input defaults replace the built-in ones.
    // ZEN is a Mentorship (VIP) perk: the others never ask for it (the server refuses anyway).
    const isVip = useIsVip();
    const {data: indicatorSource} = useGetIndicatorSource(isVip);
    const sourceKey = indicatorSource ? JSON.stringify([indicatorSource.defaults, indicatorSource.sdTf, indicatorSource.ssmtMode]) : null;
    useEffect(() => {
        if (!indicatorSource || !indicatorSource.version) {
            return;
        }
        dispatch(setIndicatorBase({
            params: mergeIndicatorParams(indicatorSource.defaults),
            sdTf: indicatorSource.sdTf ?? 'H4',
            ssmtMode: indicatorSource.ssmtMode ?? '90m',
        }));
    }, [sourceKey, dispatch]);
    // A new version (minute poll or the refresh button): the indicators are computed again at once.
    const queryClient = useQueryClient();
    const zenRefresh = useRefreshIndicatorSource();
    const zenVersionRef = useRef<number | null>(null);
    const zenVersion = indicatorSource?.version ?? null;
    useEffect(() => {
        const prev = zenVersionRef.current;
        zenVersionRef.current = zenVersion;
        if (zenVersion && prev && zenVersion !== prev) {
            queryClient.invalidateQueries(['indicators']);
            successToast(translate('zen_updated', {version: zenVersion}));
        }
    }, [zenVersion, queryClient, translate]);
    // First visit: a short tour of where things are (once; the toolbar's "?" shows it again).
    const [tourOpen, setTourOpen] = useState(false);
    const hasInstrument = !!instrument;
    useEffect(() => {
        if (!hasInstrument || mobile || readTourDone()) {
            return undefined;
        }
        const timer = window.setTimeout(() => setTourOpen(true), 1500);
        return () => window.clearTimeout(timer);
    }, [hasInstrument, mobile]);
    const handleTourOpen = useCallback(() => setTourOpen(true), []);
    const handleTourClose = useCallback(() => {
        saveTourDone();
        setTourOpen(false);
    }, []);
    const handleZenRefresh = useCallback(() => {
        zenRefresh.mutate(undefined, {
            onSuccess: (data) => {
                if (data.error) {
                    errorToast(translate('zen_sync_failed', {error: data.error}));
                } else if (data.version && data.version === zenVersionRef.current) {
                    queryClient.invalidateQueries(['indicators']);
                    successToast(translate('zen_latest', {version: data.version}));
                }
            },
            onError: () => errorToast(translate('zen_sync_failed', {error: '—'})),
        });
    }, [zenRefresh, queryClient, translate]);
    // A colour change redraws only; the server is asked again only when a computed input changes.
    const backendKey = JSON.stringify(toBackendSettings(indicatorParams));
    const stableSettings = useMemo<IBackendSettings>(() => JSON.parse(backendKey), [backendKey]);
    const handleAppearance = useCallback((next: IChartAppearance) => dispatch(setAppearance(next)), [dispatch]);
    const handleUndo = useCallback(
        () => {
            const focused = focusedRef.current;
            if (focused === 'partner3' && partner3) {
                partner3Drawings.undo();
            } else if (focused === 'partner2' && partner2) {
                partner2Drawings.undo();
            } else if (focused === 'partner' && partner) {
                partnerDrawings.undo();
            } else {
                mainDrawings.undo();
            }
        },
        [partner, partner2, partner3, partnerDrawings, partner2Drawings, partner3Drawings, mainDrawings],
    );
    const handleClearAll = useCallback(
        () => {
            mainDrawings.clear();
            if (partner) {
                partnerDrawings.clear();
            }
            if (partner2) {
                partner2Drawings.clear();
            }
            if (partner3) {
                partner3Drawings.clear();
            }
        },
        [partner, partner2, partner3, mainDrawings, partnerDrawings, partner2Drawings, partner3Drawings],
    );

    // TradingView-like shortcuts: Alt+T trend line, Alt+H horizontal, Alt+V vertical, Alt+F Fibonacci, Alt+R rectangle.
    useEffect(() => {
        const keys: Record<string, IDrawingTool> = {t: 'trendline', h: 'hline', v: 'vline', f: 'fib', r: 'rect'};
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (!e.altKey || e.ctrlKey || e.metaKey || (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'))) {
                return;
            }
            const next = keys[e.key.toLowerCase()];
            if (next) {
                e.preventDefault();
                setTool(next);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const drawFor = useCallback(
        (role: IPaneRole): IPanelDrawings => {
            const api = {main: mainDrawings, partner: partnerDrawings, partner2: partner2Drawings, partner3: partner3Drawings}[role];
            return {
                tool, magnet, hideAll, cursorMode, lockAll, stayInDrawing, appearance,
                drawings: api.drawings,
                upsert: api.upsert,
                remove: api.remove,
                undo: api.undo,
                preview: api.preview,
                commitEdit: api.commitEdit,
                onToolDone: handleToolDone,
                onTrade: handleTrade,
                onFocus: () => {
                    focusedRef.current = role;
                },
            };
        },
        [tool, magnet, hideAll, cursorMode, lockAll, stayInDrawing, appearance, mainDrawings, partnerDrawings, partner2Drawings, partner3Drawings, handleToolDone, handleTrade],
    );
    const mainDraw = useMemo(() => drawFor('main'), [drawFor]);
    const partnerDraw = useMemo(() => drawFor('partner'), [drawFor]);
    const partner2Draw = useMemo(() => drawFor('partner2'), [drawFor]);
    const partner3Draw = useMemo(() => drawFor('partner3'), [drawFor]);


    // A persisted choice that no longer exists (renamed instrument, partner of another main): repair it.
    useEffect(() => {
        if (instrument?.id && instrument.id !== instrumentId) {
            dispatch(setInstrument(instrument.id));
        }
        if (instrument && partnerId && !partner) {
            dispatch(setPartner(instrument.partners[0]?.instrument ?? null));
        }
        if (instrument && partner2Id && !partner2) {
            dispatch(setPartner2(null));
        }
        if (instrument && partner3Id && !partner3) {
            dispatch(setPartner3(null));
        }
    }, [instrument, instrumentId, partner, partnerId, partner2, partner2Id, partner3, partner3Id, dispatch]);

    const handleInstrumentChange = useCallback(
        (id: string) => {
            const next = mains.find((i) => i.id === id);
            const listed = !!instrument?.partners.some((p) => p.instrument === partnerId);
            dispatch(setInstrument(id));
            // A partner of the old symbol follows the new one's partners; a symbol typed in stays.
            if (partnerId !== null && (listed || partnerId === id)) {
                dispatch(setPartner(next?.partners[0]?.instrument ?? null));
            }
            if (partner2Id === id) {
                dispatch(setPartner2(null));
            }
            if (partner3Id === id) {
                dispatch(setPartner3(null));
            }
        },
        [mains, instrument, partnerId, partner2Id, partner3Id, dispatch],
    );
    const sourceNameOf = useCallback(
        (id: string) => SOURCE_NAMES[catalog?.instruments.find((i) => i.id === id)?.source ?? ''] ?? 'OANDA',
        [catalog],
    );
    const hasLiveOf = useCallback(
        (id: string) => catalog?.instruments.find((i) => i.id === id)?.live ?? true,
        [catalog],
    );
    const handleSelectSymbol = useCallback(
        (id: string) => {
            setSymbolOpen(false);
            if (symbolTarget === 'partner') {
                if (id !== instrument?.id) {
                    dispatch(setPartner(id));
                    if (mobile) {
                        setMobileSplit(true);
                        localStorage.setItem('zen.mobileSplit', '1');
                    }
                    if (id === partner2Id) {
                        dispatch(setPartner2(null));
                    }
                    if (id === partner3Id) {
                        dispatch(setPartner3(null));
                    }
                }
            } else if (symbolTarget === 'partner2') {
                if (id !== instrument?.id && id !== partnerId) {
                    dispatch(setPartner2(id));
                }
            } else if (symbolTarget === 'partner3') {
                if (id !== instrument?.id && id !== partnerId && id !== partner2Id) {
                    dispatch(setPartner3(id));
                }
            } else if (id !== instrumentId) {
                handleInstrumentChange(id);
            }
        },
        [symbolTarget, instrument, partnerId, partner2Id, partner3Id, handleInstrumentChange, instrumentId, dispatch, mobile],
    );

    const handleTimeframeChange = useCallback(
        (tf: string) => {
            dispatch(setTimeframe(tf));
        },
        [dispatch],
    );

    const handleMobileSplit = useCallback((id: string | null) => {
        if (id) {
            dispatch(setPartner(id));
        }
        setMobileSplit(!!id);
        localStorage.setItem('zen.mobileSplit', id ? '1' : '0');
    }, [dispatch]);

    const handlePartnerChange = useCallback(
        (id: string | null) => {
            dispatch(setPartner(id));
        },
        [dispatch],
    );

    const handlePartner2Change = useCallback(
        (id: string | null) => {
            dispatch(setPartner2(id));
        },
        [dispatch],
    );

    // Layout "N charts": the empty charts get the next partners (VIP), then other symbols with data;
    // the extra ones close.
    const handleChartCount = useCallback(
        (count: number) => {
            if (!instrument?.id) return;
            const current = [partner?.instrument ?? null, partner2?.instrument ?? null, partner3?.instrument ?? null];
            const shown = new Set([instrument.id, ...current.filter((x): x is string => !!x)]);
            const pool = [...instrument.partners.map((p) => p.instrument), ...paneSymbols.map((i) => i.id)]
                .filter((id, k, all): id is string => !!id && all.indexOf(id) === k && !shown.has(id));
            const slots = current.map((id, k) => (k + 2 <= count ? id ?? pool.shift() ?? null : null));
            dispatch(setPartner(slots[0]));
            dispatch(setPartner2(slots[1]));
            dispatch(setPartner3(slots[2]));
        },
        [instrument, partner, partner2, partner3, paneSymbols, dispatch],
    );

    const handlePartner3Change = useCallback(
        (id: string | null) => {
            dispatch(setPartner3(id));
        },
        [dispatch],
    );

    const handleTimeZoneChange = useCallback(
        (tz: ITimeZone) => {
            dispatch(setTimeZone(tz));
        },
        [dispatch],
    );

    const handleSyncToggle = useCallback(
        () => {
            dispatch(setSyncCharts(!syncCharts));
        },
        [syncCharts, dispatch],
    );

    const handleToggleModule = useCallback(
        (module: IIndicatorModuleKey) => {
            dispatch(toggleModule(module));
        },
        [dispatch],
    );

    // The legend's eye hides the whole indicator and brings back the modules that were on.
    const handleToggleIndicator = useCallback(() => {
        let back: IIndicatorModuleKey[] = ZEN_MODULES;
        if (modules.length) {
            localStorage.setItem(HIDDEN_MODULES_KEY, JSON.stringify(modules));
            back = modules;
        } else {
            try {
                const saved = JSON.parse(localStorage.getItem(HIDDEN_MODULES_KEY) ?? 'null');
                if (Array.isArray(saved) && saved.length) {
                    back = saved.filter((m) => ZEN_MODULES.includes(m));
                }
            } catch {
                // nothing saved: all modules come back
            }
        }
        back.forEach((m) => dispatch(toggleModule(m)));
    }, [modules, dispatch]);

    // TradingView's Indicators window: built-in indicators, ZEN, favourites.
    const technicals = useStore('technicals');
    const indicatorFavorites = useStore('indicatorFavorites');
    const zenOnChart = useStore('zenOnChart') && isVip;
    // The cross on ZEN's line: off the chart (its modules remembered for when it is added again).
    const handleRemoveZen = useCallback(() => {
        if (modules.length) {
            handleToggleIndicator();
        }
        dispatch(setZenOnChart(false));
    }, [modules.length, handleToggleIndicator, dispatch]);
    // Trash menu: 'Remove indicators' takes every indicator off the chart, ZEN included.
    const handleRemoveIndicators = useCallback(() => {
        technicals.forEach((t) => dispatch(removeTechnical(t.id)));
        if (zenOnChart) {
            handleRemoveZen();
        }
    }, [technicals, zenOnChart, handleRemoveZen, dispatch]);
    const [indicatorsOpen, setIndicatorsOpen] = useState(false);
    const [techSettingsId, setTechSettingsId] = useState<string | null>(null);
    const handleOpenIndicators = useCallback(() => setIndicatorsOpen(true), []);
    const handleCloseIndicators = useCallback(() => setIndicatorsOpen(false), []);
    const handleCloseTechSettings = useCallback(() => setTechSettingsId(null), []);
    const technicalCounts = useMemo(() => {
        const out: Record<string, number> = {};
        technicals.forEach((t) => {
            out[t.type] = (out[t.type] ?? 0) + 1;
        });
        return out;
    }, [technicals]);
    const handleAddIndicator = useCallback((id: string) => {
        if (id === 'zen') {
            if (!isVip) {
                return;
            }
            dispatch(setZenOnChart(true));
            if (!modules.length) {
                handleToggleIndicator();
            }
            return;
        }
        const def = TECHNICAL_BY_ID.get(id);
        if (def) {
            const inputs = defaultInputs(def);
            if (def.inputs.some((i) => i.type === 'symbol')) {
                // compared with the SMT partner (Gold -> Silver), as the user reads them together
                inputs.symbol = partner?.instrument ?? mains.find((m) => m.id !== instrument?.id)?.id ?? '';
            }
            dispatch(addTechnical({id: `${id}-${Date.now().toString(36)}`, type: id, inputs, styles: {}, hidden: false}));
        }
    }, [isVip, modules.length, handleToggleIndicator, dispatch, partner, mains, instrument]);
    const compareSymbols = useMemo(() => (catalog?.instruments ?? [])
        .filter((i) => i.id)
        .map((i) => ({value: i.id as string, label: i.label ? `${i.label} (${i.id})` : (i.id as string)})), [catalog]);
    const handleToggleIndicatorFavorite = useCallback((id: string) => dispatch(toggleIndicatorFavorite(id)), [dispatch]);
    const handleZenFavorite = useCallback(() => dispatch(toggleIndicatorFavorite('zen')), [dispatch]);
    const handleTechnicalChange = useCallback((t: ITechnical) => dispatch(updateTechnical(t)), [dispatch]);

    const handleSdTfChange = useCallback(
        (tf: string) => {
            dispatch(setSdTf(tf));
        },
        [dispatch],
    );

    const handleSsmtModeChange = useCallback(
        (mode: string) => {
            dispatch(setSsmtMode(mode));
        },
        [dispatch],
    );

    // Share of the charts' total width (dividers left out) at a pointer x, for divider `index`.
    const shareAt = useCallback((clientX: number, index: number) => {
        const rect = gridRef.current?.getBoundingClientRect();
        const width = (rect?.width ?? 0) - (paneCount - 1) * SPLITTER_PX;
        if (!rect || width <= 0) {
            return null;
        }
        return (clientX - rect.left - index * SPLITTER_PX - SPLITTER_PX / 2) / width;
    }, [paneCount]);

    const dividerIndex = (el: HTMLElement) => Number(el.dataset.index ?? 0);

    const handleSplitDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) {
            return;
        }
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragSizes(sizesFor(splitSizes, paneCount));
    }, [splitSizes, paneCount]);

    const handleSplitMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
            return;
        }
        const index = dividerIndex(e.currentTarget);
        const share = shareAt(e.clientX, index);
        if (share !== null) {
            setDragSizes((prev) => moveDivider(prev ?? sizesFor(splitSizes, paneCount), index, share));
        }
    }, [shareAt, splitSizes, paneCount]);

    const handleSplitUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
        if (dragSizes) {
            dispatch(setSplitSizes(dragSizes));
        }
        setDragSizes(null);
    }, [dragSizes, dispatch]);

    // Double click on a divider: all charts equal again.
    const handleSplitReset = useCallback(() => {
        setDragSizes(null);
        dispatch(setSplitSizes([]));
    }, [dispatch]);

    const handleSplitKey = useCallback((e: ReactKeyboardEvent<HTMLDivElement>) => {
        const steps: Record<string, number> = {ArrowLeft: -0.02, ArrowRight: 0.02};
        if (!(e.key in steps)) {
            return;
        }
        e.preventDefault();
        const index = dividerIndex(e.currentTarget);
        const current = sizesFor(splitSizes, paneCount);
        const edge = current.slice(0, index + 1).reduce((a, b) => a + b, 0);
        dispatch(setSplitSizes(moveDivider(current, index, edge + steps[e.key])));
    }, [splitSizes, paneCount, dispatch]);

    const gridStyle = useMemo(
        () => (paneCount > 1 ? {'--cols': gridColumns(sizes)} as CSSProperties : undefined),
        [paneCount, sizes],
    );
    const dragging = dragSizes !== null;

    // Full screen = the browser's full screen + no dock / bars, only the charts. Esc (or leaving the
    // browser's full screen any other way) ends it.
    const handleFullscreenToggle = useCallback(() => {
        const next = !fullscreen;
        dispatch(setFullscreen(next));
        if (next) {
            document.documentElement.requestFullscreen?.().catch(() => undefined);
        } else if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => undefined);
        }
    }, [fullscreen, dispatch]);

    useEffect(() => {
        const onChange = () => {
            if (!document.fullscreenElement) {
                dispatch(setFullscreen(false));
            }
        };
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, [dispatch]);

    // Shift+F toggles (as on TradingView); Esc leaves when the browser did not go full screen itself.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) {
                return;
            }
            if (e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && e.code === 'KeyF') {
                e.preventDefault();
                handleFullscreenToggle();
            } else if (e.key === 'Escape' && !e.defaultPrevented) {
                // Replay first (choosing the start or playing), then full screen.
                if (rp.picking) {
                    rp.cancelPicking();
                } else if (rp.replay) {
                    rp.exit();
                } else if (fullscreen && !document.fullscreenElement) {
                    dispatch(setFullscreen(false));
                }
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [handleFullscreenToggle, fullscreen, dispatch, rp]);

    // Leaving the chart page ends full screen (the dock must come back).
    useEffect(() => () => {
        dispatch(setFullscreen(false));
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => undefined);
        }
    }, [dispatch]);

    useEffect(() => {
        if (barTimerRef.current !== null) {
            window.clearTimeout(barTimerRef.current);
            barTimerRef.current = null;
        }
        if (fullscreen) {
            setBarShown(true);
            barTimerRef.current = window.setTimeout(() => setBarShown(false), 2500);
        }
        return () => {
            if (barTimerRef.current !== null) {
                window.clearTimeout(barTimerRef.current);
            }
        };
    }, [fullscreen]);

    const handleWorkspaceMove = useCallback((e: ReactMouseEvent<HTMLDivElement>) => {
        if (!fullscreen || dragSizes) {
            return;
        }
        const top = e.currentTarget.getBoundingClientRect().top;
        const near = e.clientY - top < 64;
        const onBar = (e.target as HTMLElement).closest?.('[data-quickbar]') !== null;
        setBarShown((shown) => (near || (shown && onBar)));
    }, [fullscreen, dragSizes]);

    const handleWorkspaceLeave = useCallback(() => {
        if (fullscreen) {
            setBarShown(false);
        }
    }, [fullscreen]);

    const handleRetry = useCallback(
        () => {
            refetch();
        },
        [refetch],
    );

    const panes = useMemo<IPane[]>(() => {
        if (!instrument?.id) {
            return [];
        }
        const list: IPane[] = [{
            key: 'main', instrumentId: instrument.id, title: instrument.label ?? instrument.id,
            role: 'main', draw: mainDraw,
        }];
        if (partner?.instrument) {
            list.push({
                key: 'partner', instrumentId: partner.instrument,
                title: partner.name ?? partner.instrument, role: 'partner', draw: partnerDraw,
            });
        }
        if (partner2?.instrument) {
            list.push({
                key: 'partner2', instrumentId: partner2.instrument,
                title: partner2.name ?? partner2.instrument, role: 'partner2', draw: partner2Draw,
            });
        }
        if (partner3?.instrument) {
            list.push({
                key: 'partner3', instrumentId: partner3.instrument,
                title: partner3.name ?? partner3.instrument, role: 'partner3', draw: partner3Draw,
            });
        }
        return list;
    }, [instrument, partner, partner2, partner3, mainDraw, partnerDraw, partner2Draw, partner3Draw]);
    const shownPanes = useMemo(
        () => (mobile ? panes.filter((p) => p.role === 'main' || (mobileSplit && p.role === 'partner')) : panes),
        [mobile, mobileSplit, panes],
    );

    // Every chart gets the indicator with its own Pine partner set (Silver: Gold, Copper, XAUEUR ...),
    // like adding ZEN to that symbol on TradingView. No partner set: no indicator.
    const indicatorsFor = useCallback(
        (instrumentId: string): IIndicatorSettings | undefined => {
            if (!zenOnChart) {
                return undefined;
            }
            const partners = (catalog?.instruments.find((i) => i.id === instrumentId)?.partners ?? [])
                .map((p) => p.instrument ?? '')
                .filter(Boolean);   // ZEN: the partners are always on
            return partners.length
                ? {modules, sdTf, ssmtMode, settings: stableSettings, style: indicatorParams, partners}
                : undefined;
        },
        [zenOnChart, catalog, modules, sdTf, ssmtMode, stableSettings, indicatorParams],
    );
    const paneIndicators = useMemo(
        () => new Map(panes.map((p) => [p.key, indicatorsFor(p.instrumentId)])),
        [panes, indicatorsFor],
    );

    // Camera (TradingView's snapshot): every chart on screen in one picture -> file, clipboard or a new tab.
    const snapshotsRef = useRef(new Map<string, () => IPanelSnapshot | null>());
    const handleSnapshotRegister = useCallback((key: string, take: (() => IPanelSnapshot | null) | null) => {
        if (take) {
            snapshotsRef.current.set(key, take);
        } else {
            snapshotsRef.current.delete(key);
        }
    }, []);
    const [snipping, setSnipping] = useState(false);
    // Picture -> file / clipboard / tab; region: only the part chosen with the mouse (Win+Shift+S-like).
    const deliver = useCallback(async (action: ISnapshotAction, region: IRect | null) => {
        const shots = panes.map((p) => snapshotsRef.current.get(p.key)?.() ?? null).filter((s): s is IPanelSnapshot => !!s);
        if (!shots.length || !instrument?.id) {
            return;
        }
        const now = Date.now() / 1000;
        const canvas = region
            ? cropRegion(shots, region, colors.ink, colors.surface)
            : composeSnapshot(shots, `${formatTime(now, timeZone, lang)} · ${timeZone}`);
        const d = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const name = `ZEN_${symbolName(instrument.id)}_${timeframe}${region ? '_part' : ''}_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}.png`;
        try {
            await deliverSnapshot(canvas, action, name);
            if (action !== 'open') {
                successToast(translate(action === 'copy' ? 'snapshot_copied' : 'snapshot_saved'));
            }
        } catch {
            errorToast(translate('snapshot_failed'));
        }
    }, [panes, instrument, timeZone, lang, timeframe, translate]);
    const handleSnapshot = useCallback((action: ISnapshotAction | 'region') => {
        if (action === 'region') {
            setSnipping(true);
        } else {
            deliver(action, null);
        }
    }, [deliver]);
    const handleSnipAction = useCallback((action: ISnapshotAction, region: IRect) => {
        setSnipping(false);
        deliver(action, region);
    }, [deliver]);
    const handleSnipClose = useCallback(() => setSnipping(false), []);
    // Alt+S: choose a part of the charts (Win+Shift+S itself belongs to Windows).
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyS'
                && !(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'))) {
                e.preventDefault();
                setSnipping(true);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const toolbar = (floating: boolean) => (
        <ChartToolbarComponent
            instrument={instrument}
            timeframes={catalog?.timeframes ?? []}
            timeframe={timeframe}
            partner={partner?.instrument ?? null}
            partner2={partner2?.instrument ?? null}
            partner3={partner3?.instrument ?? null}
            syncCharts={syncCharts}
            onSymbolSearch={handleOpenSymbols}
            onTimeframeChange={handleTimeframeChange}
            onPartnerChange={handlePartnerChange}
            onPartner2Change={handlePartner2Change}
            onPartner3Change={handlePartner3Change}
            onChartCount={handleChartCount}
            partnerName={partner?.name ?? partner?.instrument ?? null}
            partner2Name={partner2?.name ?? partner2?.instrument ?? null}
            partner3Name={partner3?.name ?? partner3?.instrument ?? null}
            onPartnerPick={handleOpenPartnerSymbols}
            onPartner2Pick={handleOpenPartner2Symbols}
            onPartner3Pick={handleOpenPartner3Symbols}
            onSyncToggle={handleSyncToggle}
            replayActive={replayActive}
            onReplayToggle={handleReplayToggle}
            replayEnabled={replayOn}
            fullscreen={fullscreen}
            onFullscreenToggle={handleFullscreenToggle}
            onIndicatorSettings={handleOpenIndicators}
            onSnapshot={handleSnapshot}
            onUndo={handleUndo}
            onChartSettings={handleOpenSettings}
            onTour={handleTourOpen}
            floating={floating}
        />
    );

    return (
        <div className={classNames(classes.page, {[classes.pageFull]: fullscreen})}>
            {fullscreen ? null : (mobile
                ? (
                    <MobileToolbarComponent
                        instrument={instrument}
                        timeframes={catalog?.timeframes ?? []}
                        timeframe={timeframe}
                        onSymbolSearch={handleOpenSymbols}
                        onTimeframeChange={handleTimeframeChange}
                        onIndicatorSettings={handleOpenIndicators}
                        zen={isVip ? indicatorSource ?? null : null}
                        zenRefreshing={zenRefresh.isLoading}
                        onZenRefresh={handleZenRefresh}
                        split={mobileSplit ? partner?.instrument ?? null : null}
                        onSplitChange={handleMobileSplit}
                        splitName={partner?.name ?? partner?.instrument ?? null}
                        onSplitPick={handleOpenPartnerSymbols}
                    />
                )
                : toolbar(false))}

            {isLoading ? <div className={classes.pageState}><LoaderComponent/></div> : null}
            {isError
                ? (
                    <div className={classes.pageState}>
                        <PanelStateComponent kind='error' instrument='' onRetry={handleRetry}/>
                    </div>
                )
                : null}

            {instrument?.id
                ? (
                    <div className={classes.workspace} onMouseMove={handleWorkspaceMove}
                         onMouseLeave={handleWorkspaceLeave}>
                    {fullscreen
                        ? (
                            <div data-quickbar className={classNames(classes.quickbar, {[classes.quickbarShown]: barShown})}>
                                {toolbar(true)}
                            </div>
                        )
                        : null}
                    {mobile ? null : (
                    <DrawingToolbarComponent
                        floating={fullscreen}
                        tool={tool}
                        magnet={magnet}
                        hideAll={hideAll}
                        onToolChange={setTool}
                        onMagnetToggle={handleMagnetToggle}
                        onHideAllToggle={handleHideAllToggle}
                        onClearAll={handleClearAll}
                        cursorMode={cursorMode}
                        lockAll={lockAll}
                        stayInDrawing={stayInDrawing}
                        onCursorMode={handleCursorMode}
                        onLockAllToggle={handleLockAllToggle}
                        onStayToggle={handleStayToggle}
                        onRemoveIndicators={handleRemoveIndicators}
                    />
                    )}
                    <motion.div
                        layout={!dragging}
                        ref={gridRef}
                        style={gridStyle}
                        className={classNames(classes.grid, {[classes.split]: shownPanes.length > 1, [classes.dragging]: dragging})}
                    >
                        <AnimatePresence mode='popLayout'>
                            {shownPanes.flatMap((pane, i) => [
                                i > 0
                                    ? (
                                        <div
                                            key={`divider-${i - 1}`}
                                            data-index={i - 1}
                                            className={classNames(classes.splitter, {[classes.splitterActive]: dragging})}
                                            role='separator'
                                            aria-orientation='vertical'
                                            aria-label={translate('split_resize')}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                            aria-valuenow={Math.round(sizes.slice(0, i).reduce((a, b) => a + b, 0) * 100)}
                                            title={translate('split_resize')}
                                            tabIndex={0}
                                            onPointerDown={handleSplitDown}
                                            onPointerMove={handleSplitMove}
                                            onPointerUp={handleSplitUp}
                                            onPointerCancel={handleSplitUp}
                                            onDoubleClick={handleSplitReset}
                                            onKeyDown={handleSplitKey}
                                        />
                                    )
                                    : null,
                                <motion.div
                                    layout={!dragging}
                                    key={pane.key}
                                    className={classes.cell}
                                    initial={pane.role === 'main' ? {opacity: 0, y: 14} : {opacity: 0, x: 24}}
                                    animate={{opacity: 1, x: 0, y: 0}}
                                    exit={pane.role === 'main' ? undefined : {opacity: 0, x: 24}}
                                    transition={{duration: 0.35, delay: pane.role === 'main' ? 0 : 0.06, ease: [0.22, 1, 0.36, 1]}}
                                >
                                    <ChartPanelComponent
                                        instrumentId={pane.instrumentId}
                                        title={pane.title}
                                        sourceName={sourceNameOf(pane.instrumentId)}
                                        hasLive={hasLiveOf(pane.instrumentId)}
                                        role={pane.role === 'main' ? 'main' : 'partner'}
                                        tf={timeframe}
                                        timeZone={timeZone}
                                        registerSync={registerChart}
                                        indicators={paneIndicators.get(pane.key)}
                                        draw={pane.draw}
                                        replay={rp.panel}
                                        picking={rp.picking}
                                        onPick={handleReplayStart}
                                        paper={paperOn && !mobile ? paperFor(pane.instrumentId) : undefined}
                                        trade={paperOn && !mobile ? paneTrade : undefined}
                                        snapshotKey={pane.key}
                                        onSnapshotRegister={handleSnapshotRegister}
                                        onIndicatorSettings={handleOpenIndSettings}
                                        onIndicatorHide={zenOnChart ? handleToggleIndicator : undefined}
                                        onIndicatorRemove={zenOnChart ? handleRemoveZen : undefined}
                                        onIndicatorFavorite={handleZenFavorite}
                                        indicatorFavorite={indicatorFavorites.includes('zen')}
                                        onIndicatorRefresh={indicatorSource?.configured ? handleZenRefresh : undefined}
                                        onChartSettings={handleOpenSettings}
                                        onSymbolClick={symbolOpeners[pane.role]}
                                        onTechnicalSettings={setTechSettingsId}
                                        indicatorLegend={zenOnChart ? (
                                            <ZenLegendRowComponent on={modules.length > 0} zen={indicatorSource ?? null}
                                                                      refreshing={zenRefresh.isLoading}
                                                                      onToggle={handleToggleIndicator}
                                                                      onSettings={handleOpenIndSettings}
                                                                      onRefresh={handleZenRefresh}
                                                                      onRemove={handleRemoveZen}/>
                                        ) : null}
                                    />
                                </motion.div>,
                            ])}
                        </AnimatePresence>
                    </motion.div>
                    {watchlistOpen && !fullscreen && !mobile ? (
                        <WatchlistComponent instruments={mains} quotes={quotes} current={instrumentId}
                                            onSelect={handleSelectSymbol}/>
                    ) : null}
                    <AnimatePresence>
                        {replayActive
                            ? (
                                <ReplayBarComponent
                                    key='replay-bar'
                                    replay={rp.replay}
                                    picking={rp.picking}
                                    ended={rp.ended}
                                    loading={rp.loading}
                                    tf={timeframe}
                                    timeZone={timeZone}
                                    onPickAgain={handleStartPicking}
                                    onCancelPicking={rp.cancelPicking}
                                    onStartAt={handleReplayStart}
                                    onRandom={handleRandom}
                                    onExit={rp.exit}
                                    onStep={rp.step}
                                    onTogglePlay={rp.togglePlay}
                                    onSpeed={rp.setSpeed}
                                    onStepSize={rp.setStep}
                                />
                            )
                            : null}
                    </AnimatePresence>
                    </div>
                )
                : null}
            {instrument?.id && !fullscreen && !mobile
                ? <ChartFooterComponent timeZone={timeZone} onTimeZoneChange={handleTimeZoneChange} onRange={handleRange} onGoTo={handleGoTo}/>
                : null}
            {instrument?.id && !fullscreen && paperOn && !mobile
                ? (
                    <PaperPanelComponent account={paperAccount} data={paper} waiting={paperWaiting} timeZone={timeZone}
                                         onOrder={handlePaperOrder}/>
                )
                : null}
            {snipping ? <SnipOverlayComponent onAction={handleSnipAction} onClose={handleSnipClose}/> : null}
            <OnboardingTourComponent open={tourOpen} onClose={handleTourClose}/>
            {ticket
                ? (
                    <OrderTicketComponent key={ticketKey} account={paperAccount} ticket={ticket}
                                          lotSize={paper?.lotSize(ticket.instrument) ?? 1} balance={paper?.balance ?? 0}
                                          onPlaced={handlePlaced} onClose={handleCloseTicket}/>
                )
                : null}
            <ChartSettingsComponent open={settingsOpen} appearance={appearance} onChange={handleAppearance}
                                    onClose={handleCloseSettings} initialTab={settingsTab}/>
            <IntervalDialogComponent open={intervalTyped !== null} initial={intervalTyped ?? ''}
                                     timeframes={catalog?.timeframes ?? []} onApply={handleTimeframeChange}
                                     onClose={handleCloseInterval}/>
            <SymbolSearchComponent open={symbolOpen} instruments={symbolTarget === 'main' ? mains : paneSymbols}
                                   currentId={symbolTarget === 'partner' ? partner?.instrument ?? null
                                       : symbolTarget === 'partner2' ? partner2?.instrument ?? null
                                       : symbolTarget === 'partner3' ? partner3?.instrument ?? null : instrument?.id ?? null}
                                   quotes={quotes} favorites={favorites} initialQuery={symbolTyped} onSelect={handleSelectSymbol}
                                   onToggleFavorite={handleToggleFavorite} onClose={handleCloseSymbols}/>
            <IndicatorSettingsComponent open={indSettingsOpen} params={indicatorParams} sdTf={sdTf} ssmtMode={ssmtMode}
                                        modules={modules} onToggleModule={handleToggleModule} chartTf={timeframe}
                                        onChange={handleIndicatorParams} onSdTfChange={handleSdTfChange}
                                        onSsmtModeChange={handleSsmtModeChange} onReset={handleResetIndicatorParams}
                                        tab={indTab} onTabChange={setIndTab} onClose={handleCloseIndSettings}/>
            <IndicatorsDialogComponent open={indicatorsOpen} favorites={indicatorFavorites} zenOn={zenOnChart} zenLocked={!isVip}
                                       counts={technicalCounts} onAdd={handleAddIndicator}
                                       onToggleFavorite={handleToggleIndicatorFavorite} onClose={handleCloseIndicators}/>
            <TechnicalSettingsComponent technical={technicals.find((t) => t.id === techSettingsId) ?? null}
                                        onChange={handleTechnicalChange} onClose={handleCloseTechSettings}
                                        symbols={compareSymbols}/>
        </div>
    );
}

export default ChartComponent;
