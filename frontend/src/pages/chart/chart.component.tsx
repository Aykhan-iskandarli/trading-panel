import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {useSearchParams} from 'react-router-dom';
import {useStore} from 'store/store.config';
import {
    setAppearance,
    setInstrument,
    setMagnet,
    setPartner,
    setSdTf,
    setSsmtMode,
    setSyncCharts,
    setTimeframe,
    setTimeZone,
    toggleModule,
    togglePartnerOff,
} from 'store/store.reducer';
import {IIndicatorModuleKey, ITimeZone} from 'store/store';
import LoaderComponent from 'core/shared/loader/loader.component';
import {useGetInstruments} from './actions/chart.query';
import {useChartSync} from './helpers/chart-sync';
import {useDrawings} from './helpers/drawings/use-drawings';
import {useReplay} from './helpers/use-replay';
import ReplayBarComponent from './components/replay-bar/replay-bar.component';
import {IChartAppearance, IDrawingTool} from './helpers/drawings/drawings';
import DrawingToolbarComponent from './components/drawing-toolbar/drawing-toolbar.component';
import ChartSettingsComponent from './components/chart-settings/chart-settings.component';
import {IPanelDrawings} from './components/chart-panel/chart-panel';
import ChartToolbarComponent from './components/chart-toolbar/chart-toolbar.component';
import IndicatorBarComponent from './components/indicator-bar/indicator-bar.component';
import ChartPanelComponent from './components/chart-panel/chart-panel.component';
import PanelStateComponent from './components/panel-state/panel-state.component';
import {useChartStyles} from './chart.style';
import {IIndicatorSettings} from './chart';

function ChartComponent() {

    const classes = useChartStyles();
    const dispatch = useDispatch();
    const instrumentId = useStore('instrument');
    const timeframe = useStore('timeframe');
    const partnerId = useStore('partner');
    const timeZone = useStore('timeZone');
    const syncCharts = useStore('syncCharts');
    const modules = useStore('modules');
    const sdTf = useStore('sdTf');
    const ssmtMode = useStore('ssmtMode');
    const partnersOff = useStore('partnersOff');
    const magnet = useStore('magnet');
    const appearance = useStore('appearance');
    const [tool, setTool] = useState<IDrawingTool>('cursor');
    const [hideAll, setHideAll] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    // Which chart the toolbar's undo goes to: the one touched last.
    const focusedRef = useRef<'main' | 'partner'>('main');

    const {data: catalog, isLoading, isError, refetch} = useGetInstruments();
    const registerSync = useChartSync(syncCharts && !!partnerId);

    const mains = useMemo(() => catalog?.instruments.filter((i) => i.isMain) ?? [], [catalog]);
    const instrument = useMemo(
        () => mains.find((i) => i.id === instrumentId) ?? mains[0] ?? null,
        [mains, instrumentId],
    );
    const partner = useMemo(
        () => instrument?.partners.find((p) => p.instrument === partnerId) ?? null,
        [instrument, partnerId],
    );

    const rp = useReplay(instrument?.id ?? null, timeframe);
    const replayActive = !!rp.replay || rp.picking;
    const [searchParams, setSearchParams] = useSearchParams();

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
        if (searchParams.get('replay') === '1' && instrument) {
            handleStartPicking();
            setSearchParams({}, {replace: true});
        }
    }, [searchParams, instrument, handleStartPicking, setSearchParams]);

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
        rp.start(Math.floor(t / 3600) * 3600);
    }, [instrument, rp]);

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

    const handleToolDone = useCallback(() => setTool('cursor'), []);
    const handleMagnetToggle = useCallback(() => dispatch(setMagnet(!magnet)), [dispatch, magnet]);
    const handleHideAllToggle = useCallback(() => setHideAll((v) => !v), []);
    const handleOpenSettings = useCallback(() => setSettingsOpen(true), []);
    const handleCloseSettings = useCallback(() => setSettingsOpen(false), []);
    const handleAppearance = useCallback((next: IChartAppearance) => dispatch(setAppearance(next)), [dispatch]);
    const handleUndo = useCallback(
        () => (focusedRef.current === 'partner' && partner ? partnerDrawings : mainDrawings).undo(),
        [partner, partnerDrawings, mainDrawings],
    );
    const handleClearAll = useCallback(
        () => {
            mainDrawings.clear();
            if (partner) {
                partnerDrawings.clear();
            }
        },
        [partner, mainDrawings, partnerDrawings],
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
        (role: 'main' | 'partner'): IPanelDrawings => {
            const api = role === 'main' ? mainDrawings : partnerDrawings;
            return {
                tool, magnet, hideAll, appearance,
                drawings: api.drawings,
                upsert: api.upsert,
                remove: api.remove,
                undo: api.undo,
                onToolDone: handleToolDone,
                onFocus: () => {
                    focusedRef.current = role;
                },
            };
        },
        [tool, magnet, hideAll, appearance, mainDrawings, partnerDrawings, handleToolDone],
    );
    const mainDraw = useMemo(() => drawFor('main'), [drawFor]);
    const partnerDraw = useMemo(() => drawFor('partner'), [drawFor]);

    const indicatorSettings = useMemo<IIndicatorSettings>(
        () => ({
            modules,
            sdTf,
            ssmtMode,
            partners: (instrument?.partners ?? [])
                .map((p) => p.instrument ?? '')
                .filter((id) => id && !partnersOff.includes(id)),
        }),
        [modules, sdTf, ssmtMode, instrument, partnersOff],
    );

    // A persisted choice that no longer exists (renamed instrument, partner of another main): repair it.
    useEffect(() => {
        if (instrument?.id && instrument.id !== instrumentId) {
            dispatch(setInstrument(instrument.id));
        }
        if (instrument && partnerId && !partner) {
            dispatch(setPartner(instrument.partners[0]?.instrument ?? null));
        }
    }, [instrument, instrumentId, partner, partnerId, dispatch]);

    const handleInstrumentChange = useCallback(
        (id: string) => {
            const next = mains.find((i) => i.id === id);
            dispatch(setInstrument(id));
            if (partnerId !== null) {
                dispatch(setPartner(next?.partners[0]?.instrument ?? null));
            }
        },
        [mains, partnerId, dispatch],
    );

    const handleTimeframeChange = useCallback(
        (tf: string) => {
            dispatch(setTimeframe(tf));
        },
        [dispatch],
    );

    const handlePartnerChange = useCallback(
        (id: string | null) => {
            dispatch(setPartner(id));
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

    const handleTogglePartner = useCallback(
        (id: string) => {
            dispatch(togglePartnerOff(id));
        },
        [dispatch],
    );

    const handleRetry = useCallback(
        () => {
            refetch();
        },
        [refetch],
    );

    return (
        <div className={classes.page}>
            <ChartToolbarComponent
                mains={mains}
                instrument={instrument}
                timeframes={catalog?.timeframes ?? []}
                timeframe={timeframe}
                partner={partner?.instrument ?? null}
                timeZone={timeZone}
                syncCharts={syncCharts}
                onInstrumentChange={handleInstrumentChange}
                onTimeframeChange={handleTimeframeChange}
                onPartnerChange={handlePartnerChange}
                onTimeZoneChange={handleTimeZoneChange}
                onSyncToggle={handleSyncToggle}
                replayActive={replayActive}
                onReplayToggle={handleReplayToggle}
            />
            {instrument
                ? (
                    <IndicatorBarComponent
                        modules={modules}
                        sdTf={sdTf}
                        ssmtMode={ssmtMode}
                        chartTf={timeframe}
                        partners={instrument.partners}
                        partnersOff={partnersOff}
                        onToggleModule={handleToggleModule}
                        onSdTfChange={handleSdTfChange}
                        onSsmtModeChange={handleSsmtModeChange}
                        onTogglePartner={handleTogglePartner}
                    />
                )
                : null}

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
                    <div className={classes.workspace}>
                    <DrawingToolbarComponent
                        tool={tool}
                        magnet={magnet}
                        hideAll={hideAll}
                        onToolChange={setTool}
                        onMagnetToggle={handleMagnetToggle}
                        onHideAllToggle={handleHideAllToggle}
                        onUndo={handleUndo}
                        onClearAll={handleClearAll}
                        onOpenSettings={handleOpenSettings}
                    />
                    <motion.div layout className={classNames(classes.grid, {[classes.split]: !!partner})}>
                        <motion.div
                            layout
                            key={`main-${instrument.id}`}
                            className={classes.cell}
                            initial={{opacity: 0, y: 14}}
                            animate={{opacity: 1, y: 0}}
                            transition={{duration: 0.35, ease: [0.22, 1, 0.36, 1]}}
                        >
                            <ChartPanelComponent
                                instrumentId={instrument.id}
                                title={instrument.label ?? instrument.id}
                                role='main'
                                tf={timeframe}
                                timeZone={timeZone}
                                registerSync={registerSync}
                                indicators={indicatorSettings}
                                draw={mainDraw}
                                replay={rp.panel}
                                picking={rp.picking}
                                onPick={rp.start}
                            />
                        </motion.div>
                        <AnimatePresence mode='popLayout'>
                            {partner?.instrument
                                ? (
                                    <motion.div
                                        layout
                                        key={`partner-${partner.instrument}`}
                                        className={classes.cell}
                                        initial={{opacity: 0, x: 24}}
                                        animate={{opacity: 1, x: 0}}
                                        exit={{opacity: 0, x: 24}}
                                        transition={{duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1]}}
                                    >
                                        <ChartPanelComponent
                                            instrumentId={partner.instrument}
                                            title={partner.name ?? partner.instrument}
                                            role='partner'
                                            tf={timeframe}
                                            timeZone={timeZone}
                                            registerSync={registerSync}
                                            draw={partnerDraw}
                                            replay={rp.panel}
                                            picking={rp.picking}
                                            onPick={rp.start}
                                        />
                                    </motion.div>
                                )
                                : null}
                        </AnimatePresence>
                    </motion.div>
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
                                    onStartAt={rp.start}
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
            <ChartSettingsComponent open={settingsOpen} appearance={appearance} onChange={handleAppearance}
                                    onClose={handleCloseSettings}/>
        </div>
    );
}

export default ChartComponent;
