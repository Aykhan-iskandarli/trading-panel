import {useCallback, useEffect, useMemo, useRef} from 'react';
import {AnimatePresence} from 'framer-motion';
import {useQueryClient} from 'react-query';
import {useDispatch} from 'react-redux';
import {useNavigate} from 'react-router-dom';
import {setInstrument, setPartner, setTimeframe} from 'store/store.reducer';
import {Routes} from 'router/routes';
import {successToast} from 'core/shared/toast/toast';
import useLocalization from 'assets/lang';
import {useGetInstruments} from 'pages/chart/actions/chart.query';
import {useGetMarketStatus} from './actions/data.query';
import {useCancelSync, useSaveToken, useStartSync} from './actions/data.mutation';
import TokenCardComponent from './components/token-card/token-card.component';
import SyncFormComponent from './components/sync-form/sync-form.component';
import SyncProgressComponent from './components/sync-progress/sync-progress.component';
import SeriesTableComponent from './components/series-table/series-table.component';
import LiveCardComponent from './components/live-card/live-card.component';
import {ISyncGroup} from './components/sync-form/sync-form';
import {ISeriesRow} from './components/series-table/series-table';
import {useDataStyles} from './data.style';
import {ISaveTokenParams, IStartSyncParams} from './data';

function DataComponent() {

    const translate = useLocalization();
    const classes = useDataStyles();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const {data: catalog, isLoading: loadingCatalog} = useGetInstruments();
    const {data: status, isError: statusFailed} = useGetMarketStatus();
    const {mutate: saveToken, isLoading: savingToken} = useSaveToken();
    const {mutate: startSync, isLoading: startingSync} = useStartSync();
    const {mutate: cancelSync, isLoading: cancelling} = useCancelSync();

    const job = status?.job ?? null;
    const running = job?.status === 'running';

    const labels = useMemo(() => {
        const map: Record<string, string> = {};
        for (const i of catalog?.instruments ?? []) {
            if (i.id) {
                map[i.id] = i.label ?? i.id;
            }
        }
        return map;
    }, [catalog]);

    // One group per main instrument: itself plus the partners the indicator uses.
    const groups = useMemo<ISyncGroup[]>(
        () => (catalog?.instruments ?? []).filter((i) => i.isMain && i.id).map((main) => ({
            key: main.id as string,
            label: translate('data_group', {name: main.label ?? main.id ?? ''}),
            instruments: [main.id as string, ...main.partners.map((p) => p.instrument ?? '')]
                .filter(Boolean)
                .map((id) => ({id, label: labels[id] ?? id})),
        })),
        [catalog, labels, translate],
    );

    const rows = useMemo<ISeriesRow[]>(
        () => (catalog?.instruments ?? []).flatMap((i) => i.series.map((s) => ({
            key: `${i.id}-${s.tf}`,
            instrument: i.id ?? '',
            label: i.label ?? i.id ?? '',
            tf: s.tf ?? '',
            bars: s.bars ?? 0,
            first: s.first,
            last: s.last,
        }))),
        [catalog],
    );

    // When a sync ends, the chart must see the new bars.
    const previous = useRef<string | null>(null);
    useEffect(() => {
        const now = job?.status ?? null;
        if (previous.current === 'running' && now !== 'running') {
            queryClient.invalidateQueries('instruments');
            queryClient.invalidateQueries('candles');
            queryClient.invalidateQueries('indicators');
        }
        previous.current = now;
    }, [job?.status, queryClient]);

    // Keep the table fresh while a sync writes.
    useEffect(() => {
        if (!running) {
            return undefined;
        }
        const timer = window.setInterval(() => queryClient.invalidateQueries('instruments'), 5000);
        return () => window.clearInterval(timer);
    }, [running, queryClient]);

    const handleSaveToken = useCallback(
        (params: ISaveTokenParams) => {
            saveToken(params, {
                onSuccess: () => successToast(translate('data_token_saved')),
            });
        },
        [saveToken, translate],
    );

    const handleStart = useCallback(
        (params: IStartSyncParams) => {
            startSync(params, {
                onSuccess: () => successToast(translate('data_sync_started')),
            });
        },
        [startSync, translate],
    );

    const handleCancel = useCallback(
        () => {
            cancelSync();
        },
        [cancelSync],
    );

    const handleOpenChart = useCallback(
        (instrument: string, tf: string) => {
            const main = catalog?.instruments.find((i) => i.id === instrument && i.isMain)
                ?? catalog?.instruments.find((i) => i.isMain && i.partners.some((p) => p.instrument === instrument));
            if (main?.id) {
                dispatch(setInstrument(main.id));
                if (main.id !== instrument) {
                    dispatch(setPartner(instrument));
                }
            }
            dispatch(setTimeframe(tf));
            navigate(Routes.chart);
        },
        [catalog, dispatch, navigate],
    );

    return (
        <div className={classes.page}>
            <div className={classes.inner}>
                <header className={classes.hero}>
                    <h1>{translate('data_title')}</h1>
                    <p>{translate('data_subtitle')}</p>
                </header>
                <TokenCardComponent
                    configured={status?.configured ?? false}
                    unreachable={statusFailed && !status}
                    environment={status?.environment ?? 'practice'}
                    saving={savingToken}
                    onSave={handleSaveToken}
                />
                {status?.live && status.configured ? <LiveCardComponent live={status.live}/> : null}
                <SyncFormComponent
                    groups={groups}
                    disabled={!status?.configured || running}
                    starting={startingSync}
                    onStart={handleStart}
                />
                <AnimatePresence>
                    {job
                        ? <SyncProgressComponent key='progress' job={job} labels={labels} cancelling={cancelling}
                                                 onCancel={handleCancel}/>
                        : null}
                </AnimatePresence>
                <SeriesTableComponent rows={rows} loading={loadingCatalog} onOpenChart={handleOpenChart}/>
            </div>
        </div>
    );
}

export default DataComponent;
