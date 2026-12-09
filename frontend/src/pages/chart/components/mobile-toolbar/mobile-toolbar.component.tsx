import {MouseEvent, useCallback, useState} from 'react';
import {Drawer} from 'antd';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {useStore} from 'store/store.config';
import {setChartType, toggleTfFavorite} from 'store/store.reducer';
import {IChartType} from 'store/store';
import useLocalization from 'assets/lang';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import SearchIcon from 'assets/images/icons/search.icon';
import RefreshIcon from 'assets/images/icons/refresh.icon';
import LayoutSplitIcon from 'assets/images/icons/layout-split.icon';
import {symbolOf} from '../symbol-search/symbol-search.component';
import ChartTypeIconComponent from 'assets/images/icons/chart-type.icon';
import {CHART_TYPES, tfLabel} from '../chart-toolbar/chart-toolbar.component';
import IntervalMenuComponent from '../interval-menu/interval-menu.component';
import {useMobileToolbarStyles} from './mobile-toolbar.style';
import {IMobileToolbar} from './mobile-toolbar';

// Phone bar as TradingView's app: one rounded pill with the symbol and the chart type, the timeframe,
// a round "+" for a second chart, then ZEN and its settings. Lists open as bottom sheets.
function MobileToolbarComponent({
    instrument, timeframes, timeframe, onSymbolSearch, onTimeframeChange, onIndicatorSettings,
    zen, zenRefreshing, onZenRefresh, split, onSplitChange, splitName, onSplitPick,
}: IMobileToolbar) {

    const translate = useLocalization();
    const classes = useMobileToolbarStyles();
    const [tfOpen, setTfOpen] = useState(false);
    const [splitOpen, setSplitOpen] = useState(false);
    const [typeOpen, setTypeOpen] = useState(false);
    const chartType = useStore('chartType');
    const dispatch = useDispatch();
    const tfFavorites = useStore('tfFavorites');
    const partners = instrument?.partners.filter((p) => p.instrument) ?? [];

    const handleTfOpen = useCallback(() => setTfOpen(true), []);
    const handleTfClose = useCallback(() => setTfOpen(false), []);

    // No partner list (not VIP): "+" goes straight to the symbol search for the 2nd chart.
    const handleSplitOpen = useCallback(() => {
        if (partners.length || split) {
            setSplitOpen(true);
        } else {
            onSplitPick();
        }
    }, [partners.length, split, onSplitPick]);
    const handleSplitOther = useCallback(() => {
        setSplitOpen(false);
        onSplitPick();
    }, [onSplitPick]);
    const handleSplitClose = useCallback(() => setSplitOpen(false), []);

    const handleSplitPick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            onSplitChange(event.currentTarget.dataset.id || null);
            setSplitOpen(false);
        },
        [onSplitChange],
    );

    const handleTfPick = useCallback(
        (tf: string) => {
            onTimeframeChange(tf);
            setTfOpen(false);
        },
        [onTimeframeChange],
    );

    const handleTypeOpen = useCallback(() => setTypeOpen(true), []);
    const handleTypeClose = useCallback(() => setTypeOpen(false), []);
    const handleTypePick = useCallback((event: MouseEvent<HTMLButtonElement>) => {
        dispatch(setChartType(event.currentTarget.dataset.id as IChartType));
        setTypeOpen(false);
    }, [dispatch]);

    const handleTfFavorite = useCallback((tf: string) => dispatch(toggleTfFavorite(tf)), [dispatch]);

    return (
        <div className={classes.bar}>
            <div className={classes.pill}>
                <button type='button' className={classes.symbol} onClick={onSymbolSearch} aria-haspopup='dialog'
                        aria-label={`${translate('symbol_search')}: ${instrument ? symbolOf(instrument) : ''}`}>
                    {instrument ? null : <SearchIcon size={16}/>}
                    <span className={classes.symbolName}>{instrument ? symbolOf(instrument) : translate('symbol_search')}</span>
                </button>
                <span className={classes.pillLine}/>
                <button type='button' className={classes.pillPart} onClick={handleTfOpen} aria-haspopup='dialog'
                        aria-label={`${translate('timeframe')}: ${timeframe}`}>
                    {tfLabel(timeframe)}
                </button>
                <span className={classes.pillLine}/>
                <button type='button' className={classNames(classes.pillPart, classes.pillIcon)} onClick={handleTypeOpen}
                        aria-haspopup='dialog' aria-label={translate(`ct_${chartType}`)}>
                    <ChartTypeIconComponent type={chartType} size={22} stroke={1.2}/>
                </button>
            </div>
            <button type='button' aria-haspopup='dialog' aria-label={translate('mobile_split')}
                    className={classNames(classes.round, {[classes.roundOn]: !!split})} onClick={handleSplitOpen}>
                <svg width='18' height='18' viewBox='0 0 18 18' aria-hidden='true'>
                    <path d='M9 3v12M3 9h12' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round'/>
                </svg>
            </button>

            <div className={classes.spacer}/>

            {zen?.configured ? (
                <button type='button'
                        className={classNames(classes.button, classes.zen, {[classes.zenAlert]: zen.outdated || !!zen.error})}
                        aria-label={translate('zen_refresh')} disabled={zenRefreshing} onClick={onZenRefresh}>
                    {zen.version ? `v${zen.version}` : 'ZEN'}
                    <RefreshIcon size={14} className={classNames({[classes.spin]: zenRefreshing})}/>
                </button>
            ) : null}
            <button type='button' className={classNames(classes.button, classes.icon)} aria-label={translate('ind_settings')}
                    disabled={!instrument} onClick={onIndicatorSettings}>
                <DrawingToolIcon name='settings' size={18}/>
            </button>

            <Drawer open={tfOpen} onClose={handleTfClose} placement='bottom' height='auto' title={translate('timeframe')}
                    rootClassName={classes.sheet}>
                <IntervalMenuComponent touch timeframes={timeframes} available={instrument?.timeframes ?? []}
                                       current={timeframe} favorites={tfFavorites} onPick={handleTfPick}
                                       onToggleFavorite={handleTfFavorite}/>
            </Drawer>

            <Drawer open={typeOpen} onClose={handleTypeClose} placement='bottom' height='auto'
                    title={translate('chart_type')} rootClassName={classes.sheet}>
                <div className={classes.splitList}>
                    {CHART_TYPES.map((t) => (
                        <button key={t} type='button' data-id={t} aria-pressed={chartType === t}
                                className={classNames(classes.splitOption, {[classes.tfOn]: chartType === t})}
                                onClick={handleTypePick}>
                            <ChartTypeIconComponent type={t} size={22} stroke={1.2}/>
                            {translate(`ct_${t}`)}
                        </button>
                    ))}
                </div>
            </Drawer>

            <Drawer open={splitOpen} onClose={handleSplitClose} placement='bottom' height='auto'
                    title={translate('mobile_split')} rootClassName={classes.sheet}>
                <div className={classes.splitList}>
                    <button type='button' data-id='' aria-pressed={!split}
                            className={classNames(classes.splitOption, {[classes.tfOn]: !split})} onClick={handleSplitPick}>
                        <span className={classes.splitOne}/>
                        {translate('partner_none')}
                    </button>
                    {partners.map((p) => (
                        <button key={p.instrument} type='button' data-id={p.instrument ?? ''} aria-pressed={split === p.instrument}
                                className={classNames(classes.splitOption, {[classes.tfOn]: split === p.instrument})}
                                onClick={handleSplitPick}>
                            <LayoutSplitIcon size={20}/>
                            {translate('mobile_split_with', {name: p.name ?? p.instrument ?? ''})}
                        </button>
                    ))}
                    {split && !partners.some((p) => p.instrument === split) ? (
                        <button type='button' data-id={split} aria-pressed className={classNames(classes.splitOption, classes.tfOn)}
                                onClick={handleSplitPick}>
                            <LayoutSplitIcon size={20}/>
                            {translate('mobile_split_with', {name: splitName ?? split})}
                        </button>
                    ) : null}
                    <button type='button' className={classes.splitOption} onClick={handleSplitOther}>
                        <SearchIcon size={20}/>
                        {translate('pick_symbol')}
                    </button>
                </div>
            </Drawer>
        </div>
    );
}

export default MobileToolbarComponent;
