import {useCallback, useEffect, useMemo} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {useStore} from 'store/store.config';
import {
    setInstrument,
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
                                        />
                                    </motion.div>
                                )
                                : null}
                        </AnimatePresence>
                    </motion.div>
                )
                : null}
        </div>
    );
}

export default ChartComponent;
