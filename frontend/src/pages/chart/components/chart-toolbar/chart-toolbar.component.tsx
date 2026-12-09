import {useCallback, useMemo, useState} from 'react';
import {Dropdown, Tooltip} from 'antd';
import type {MenuProps} from 'antd';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {IChartType} from 'store/store';
import {useStore} from 'store/store.config';
import {setChartType, toggleTfFavorite} from 'store/store.reducer';
import useLocalization from 'assets/lang';
import LinkIcon from 'assets/images/icons/link.icon';
import ReplayIcon from 'assets/images/icons/replay.icon';
import ExpandIcon from 'assets/images/icons/expand.icon';
import SearchIcon from 'assets/images/icons/search.icon';
import ChevronDownIcon from 'assets/images/icons/chevron-down.icon';
import CollapseIcon from 'assets/images/icons/collapse.icon';
import CameraIcon from 'assets/images/icons/camera.icon';
import LayoutSplitIcon from 'assets/images/icons/layout-split.icon';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import ChartTypeIconComponent from 'assets/images/icons/chart-type.icon';
import IndicatorsIconComponent from 'assets/images/icons/indicators.icon';
import ProfileMenuComponent from 'core/layouts/components/profile-menu/profile-menu.component';
import {symbolOf} from '../symbol-search/symbol-search.component';
import IntervalMenuComponent from '../interval-menu/interval-menu.component';
import {useChartToolbarStyles} from './chart-toolbar.style';
import {IChartToolbar} from './chart-toolbar';

const NO_PARTNER = 'none';
const PICK = '__pick';
export const CHART_TYPES: IChartType[] = ['bars', 'candles', 'hollow', 'line', 'area', 'baseline', 'heikin'];

// Interval names as on TradingView: S15 -> 15s, M5 -> 5m, H4 -> 4h, MN3 -> 3M; D / W stay.
export const tfLabel = (tf: string): string =>
    tf.replace(/^MN(\d+)$/, '$1M').replace(/^S(\d+)$/, '$1s').replace(/^M(\d+)$/, '$1m').replace(/^H(\d+)$/, '$1h');

// One thin row in the TradingView order: symbol | intervals | layout | indicators | replay ... zone, tools.
function ChartToolbarComponent({
    instrument, timeframes, timeframe, partner, partner2, partner3, syncCharts,
    onSymbolSearch, onTimeframeChange, onPartnerChange, onPartner2Change, onPartner3Change, onChartCount, onSyncToggle,
    partnerName, partner2Name, partner3Name, onPartnerPick, onPartner2Pick, onPartner3Pick,
    replayActive, onReplayToggle, replayEnabled, fullscreen, onFullscreenToggle, onIndicatorSettings, onSnapshot,
    onUndo, onChartSettings, onTour, floating = false,
}: IChartToolbar) {

    const translate = useLocalization();
    const classes = useChartToolbarStyles();
    const dispatch = useDispatch();
    const chartType = useStore('chartType');
    const tfFavorites = useStore('tfFavorites');

    // TradingView's chart type menu: bars, candles, hollow candles, line, area, baseline, Heikin Ashi.
    const chartTypeMenu = useMemo<MenuProps>(() => ({
        items: CHART_TYPES.map((t) => ({key: t, icon: <ChartTypeIconComponent type={t} size={22} stroke={1.2}/>, label: translate(`ct_${t}`)})),
        selectable: true,
        selectedKeys: [chartType],
        onClick: ({key}) => dispatch(setChartType(key as IChartType)),
    }), [chartType, translate, dispatch]);

    const snapshotMenu = useMemo<MenuProps>(() => ({
        items: [
            {key: 'region', label: `${translate('snip_menu')} (Alt+S)`},
            {type: 'divider'},
            {key: 'download', label: translate('snapshot_download')},
            {key: 'copy', label: translate('snapshot_copy')},
            {key: 'open', label: translate('snapshot_open')},
        ],
        onClick: ({key}) => onSnapshot(key as 'download' | 'copy' | 'open' | 'region'),
    }), [translate, onSnapshot]);

    const partners = useMemo(() => instrument?.partners ?? [], [instrument]);
    // Layout: the second chart, then the third. VIP see the SMT partners; everyone can pick any
    // symbol ("Other symbol..." opens the symbol search for that chart).
    const layoutMenu = useMemo<MenuProps>(() => {
        const listed = (id: string | null) => partners.some((p) => p.instrument === id);
        const second = [
            ...partners.map((p) => ({key: `p:${p.instrument}`, label: p.name ?? p.instrument})),
            ...(partner && !listed(partner) ? [{key: `p:${partner}`, label: partnerName ?? partner}] : []),
            {key: `p:${PICK}`, label: translate('pick_symbol')},
            {key: `p:${NO_PARTNER}`, label: translate('partner_none')},
        ];
        const count = 1 + (partner ? 1 : 0) + (partner2 ? 1 : 0) + (partner3 ? 1 : 0);
        const items: MenuProps['items'] = [{
            key: 'gn',
            type: 'group',
            label: translate('chart_count'),
            children: [1, 2, 3, 4].map((n) => ({
                key: `n:${n}`,
                label: (
                    <span className={classes.layoutItem}>
                        <svg width='22' height='14' viewBox='0 0 22 14' aria-hidden='true'>
                            <rect x='0.75' y='0.75' width='20.5' height='12.5' rx='2' fill='none' stroke='currentColor' strokeWidth='1.3'/>
                            {Array.from({length: n - 1}, (_, k) => {
                                const x = 0.75 + (20.5 / n) * (k + 1);
                                return <line key={k} x1={x} x2={x} y1={1} y2={13} stroke='currentColor' strokeWidth='1.3'/>;
                            })}
                        </svg>
                        {translate('charts_n', {n: String(n)})}
                    </span>
                ),
            })),
        }, {type: 'divider'}, {
            key: 'g2', type: 'group', label: translate(partners.length ? 'partner' : 'second_chart'), children: second,
        }];
        if (partner) {
            const third = partners.filter((p) => p.instrument && p.instrument !== partner);
            items.push({type: 'divider'}, {
                key: 'g3',
                type: 'group',
                label: translate('third_chart'),
                children: [
                    ...third.map((p) => ({key: `q:${p.instrument}`, label: p.name ?? p.instrument})),
                    ...(partner2 && !listed(partner2) ? [{key: `q:${partner2}`, label: partner2Name ?? partner2}] : []),
                    {key: `q:${PICK}`, label: translate('pick_symbol')},
                    {key: `q:${NO_PARTNER}`, label: translate('partner2_none')},
                ],
            });
        }
        if (partner && partner2) {
            const fourth = partners.filter((p) => p.instrument && p.instrument !== partner && p.instrument !== partner2);
            items.push({type: 'divider'}, {
                key: 'g4',
                type: 'group',
                label: translate('fourth_chart'),
                children: [
                    ...fourth.map((p) => ({key: `r:${p.instrument}`, label: p.name ?? p.instrument})),
                    ...(partner3 && !listed(partner3) ? [{key: `r:${partner3}`, label: partner3Name ?? partner3}] : []),
                    {key: `r:${PICK}`, label: translate('pick_symbol')},
                    {key: `r:${NO_PARTNER}`, label: translate('partner2_none')},
                ],
            });
        }
        return {
            items,
            selectable: true,
            selectedKeys: [`n:${count}`, `p:${partner ?? NO_PARTNER}`, `q:${partner2 ?? NO_PARTNER}`, `r:${partner3 ?? NO_PARTNER}`],
            onClick: ({key}) => {
                const [kind, id] = [key.slice(0, 1), key.slice(2)];
                if (kind === 'n') {
                    onChartCount(Number(id));
                    return;
                }
                if (id === PICK) {
                    ({p: onPartnerPick, q: onPartner2Pick, r: onPartner3Pick}[kind] ?? onPartnerPick)();
                    return;
                }
                const value = id === NO_PARTNER ? null : id;
                if (kind === 'p') {
                    onPartnerChange(value);
                } else if (kind === 'q') {
                    onPartner2Change(value);
                } else {
                    onPartner3Change(value);
                }
            },
        };
    }, [partners, partner, partner2, partner3, partnerName, partner2Name, partner3Name, translate, onPartnerChange,
        onPartner2Change, onPartner3Change, onChartCount, onPartnerPick, onPartner2Pick, onPartner3Pick, classes]);

    // TradingView: the row shows the starred intervals (and the chart's own, starred or not).
    const rowTimeframes = useMemo(
        () => timeframes.filter((tf) => tfFavorites.includes(tf) || tf === timeframe),
        [timeframes, timeframe, tfFavorites],
    );

    const [intervalsOpen, setIntervalsOpen] = useState(false);

    const handleIntervalPick = useCallback((tf: string) => {
        setIntervalsOpen(false);
        onTimeframeChange(tf);
    }, [onTimeframeChange]);

    const handleTfFavorite = useCallback((tf: string) => {
        dispatch(toggleTfFavorite(tf));
    }, [dispatch]);

    const renderIntervals = useCallback(() => (
        <IntervalMenuComponent timeframes={timeframes} available={instrument?.timeframes ?? []} current={timeframe}
                               favorites={tfFavorites} onPick={handleIntervalPick} onToggleFavorite={handleTfFavorite}/>
    ), [timeframes, instrument, timeframe, tfFavorites, handleIntervalPick, handleTfFavorite]);

    const handleTimeframe = useCallback(
        (e: React.MouseEvent<HTMLButtonElement>) => {
            onTimeframeChange(e.currentTarget.value);
        },
        [onTimeframeChange],
    );

    const layoutLabel = partner
        ? [partnerName ?? partner, partner2 ? partner2Name ?? partner2 : null, partner3 ? partner3Name ?? partner3 : null]
            .filter(Boolean).join(' + ')
        : null;

    return (
        <div className={classNames(classes.toolbar, {[classes.floating]: floating})} role='toolbar'
             aria-label={translate('chart_toolbar')}>
            {floating ? null : <ProfileMenuComponent/>}
            <button type='button' className={classNames(classes.button, classes.symbol)} onClick={onSymbolSearch} data-tour='symbol'
                    aria-haspopup='dialog' aria-label={`${translate('symbol_search')}: ${instrument ? symbolOf(instrument) : ''}`}>
                <SearchIcon size={14}/>
                <span>{instrument ? symbolOf(instrument) : translate('symbol_search')}</span>
            </button>
            <span className={classes.divider}/>
            <div className={classes.intervals} role='radiogroup' aria-label={translate('timeframe')} data-tour='timeframe'>
                {rowTimeframes.map((tf) => {
                    const available = instrument?.timeframes.includes(tf) ?? false;
                    const button = (
                        <button key={tf} type='button' role='radio' aria-checked={tf === timeframe} value={tf}
                                className={classNames(classes.button, classes.interval, {[classes.intervalOn]: tf === timeframe})}
                                disabled={!available} onClick={handleTimeframe}>
                            {tfLabel(tf)}
                        </button>
                    );
                    return available ? button : <Tooltip key={tf} title={translate('tf_unavailable')}>{button}</Tooltip>;
                })}
                <Dropdown menu={{items: []}} popupRender={renderIntervals} trigger={['click']} open={intervalsOpen}
                          onOpenChange={setIntervalsOpen} placement='bottomLeft'>
                    <button type='button' className={classNames(classes.button, classes.icon, classes.intervalMore)}
                            aria-label={translate('tf_all')} aria-haspopup='menu'>
                        <ChevronDownIcon size={14}/>
                    </button>
                </Dropdown>
            </div>
            <span className={classes.divider}/>
            <Dropdown menu={chartTypeMenu} trigger={['click']}>
                <Tooltip title={translate(`ct_${chartType}`)} placement='bottom'>
                    <button type='button' className={classNames(classes.button, classes.icon)} aria-label={translate('chart_type')}>
                        <ChartTypeIconComponent type={chartType} size={24} stroke={1.2}/>
                    </button>
                </Tooltip>
            </Dropdown>
            <span className={classes.divider}/>
            <Dropdown menu={layoutMenu} trigger={['click']}>
                <button type='button' className={classNames(classes.button, {[classes.buttonOn]: !!partner})}
                        data-tour='partner' aria-label={translate('partner')}>
                    <LayoutSplitIcon size={18}/>
                    {layoutLabel ? <span className={classes.text}>{layoutLabel}</span> : null}
                    <ChevronDownIcon size={13} className={classes.chevron}/>
                </button>
            </Dropdown>
            <Tooltip title={translate('sync_charts')}>
                <button type='button' className={classNames(classes.button, classes.icon, {[classes.buttonOn]: syncCharts && !!partner})}
                        aria-label={translate('sync_charts')} aria-pressed={syncCharts} disabled={!partner} onClick={onSyncToggle}>
                    <LinkIcon size={18}/>
                </button>
            </Tooltip>
            <span className={classes.divider}/>
            <button type='button' className={classes.button} data-tour='ind-settings'
                    aria-label={translate('ind_settings')} disabled={!instrument} onClick={onIndicatorSettings}>
                <IndicatorsIconComponent size={22} stroke={1.3}/>
                <span className={classNames(classes.text, classes.textWide)}>{translate('tb_indicators')}</span>
            </button>
            {replayEnabled || replayActive ? (
                <>
                    <span className={classes.divider}/>
                    <button type='button' data-tour='replay'
                            className={classNames(classes.button, {[classes.buttonOn]: replayActive})}
                            aria-label={translate(replayActive ? 'replay_exit' : 'replay_start')} aria-pressed={replayActive}
                            disabled={!instrument} onClick={onReplayToggle}>
                        <ReplayIcon size={18}/>
                        <span className={classNames(classes.text, classes.textWide)}>{translate('tb_replay')}</span>
                    </button>
                </>
            ) : null}
            <span className={classes.divider}/>
            <Tooltip title={`${translate('draw_undo')} (Ctrl+Z)`}>
                <button type='button' className={classNames(classes.button, classes.icon)} aria-label={translate('draw_undo')} onClick={onUndo}>
                    <DrawingToolIcon name='undo' size={20} stroke={1.4}/>
                </button>
            </Tooltip>
            <span className={classes.spacer}/>
            <Tooltip title={translate('chart_settings')}>
                <button type='button' className={classNames(classes.button, classes.icon)} aria-label={translate('chart_settings')}
                        data-tour='chart-settings' onClick={onChartSettings}>
                    <DrawingToolIcon name='settings' size={20} stroke={1.4}/>
                </button>
            </Tooltip>
            <Dropdown menu={snapshotMenu} trigger={['click']} placement='bottomRight' disabled={!instrument}>
                <Tooltip title={translate('snapshot')} placement='bottom'>
                    <button type='button' className={classNames(classes.button, classes.icon)} aria-label={translate('snapshot')}
                            disabled={!instrument} data-tour='snapshot'>
                        <CameraIcon size={18}/>
                    </button>
                </Tooltip>
            </Dropdown>
            <Tooltip title={translate(fullscreen ? 'fullscreen_exit' : 'fullscreen_enter')}>
                <button type='button' className={classNames(classes.button, classes.icon, {[classes.buttonOn]: fullscreen})}
                        aria-label={translate(fullscreen ? 'fullscreen_exit' : 'fullscreen_enter')} aria-pressed={fullscreen}
                        onClick={onFullscreenToggle}>
                    {fullscreen ? <CollapseIcon size={18}/> : <ExpandIcon size={18}/>}
                </button>
            </Tooltip>
            {floating ? null : (
                <Tooltip title={translate('tour_open')}>
                    <button type='button' className={classNames(classes.button, classes.icon, classes.help)} data-tour='tour'
                            aria-label={translate('tour_open')} onClick={onTour}>
                        ?
                    </button>
                </Tooltip>
            )}
        </div>
    );
}

export default ChartToolbarComponent;
