import {MouseEvent, useCallback, useMemo, useState} from 'react';
import {Tooltip} from 'antd';
import classNames from 'classnames';
import {useLocation, useNavigate} from 'react-router-dom';
import {useDispatch} from 'react-redux';
import {useStore} from 'store/store.config';
import {setWatchlistOpen} from 'store/store.reducer';
import {useGetAccess} from 'core/auth/auth.query';
import {useIsMobile} from 'core/helpers/use-media';
import AccessSettingsComponent from '../access-settings/access-settings.component';
import ProfileMenuComponent from '../profile-menu/profile-menu.component';
import {Routes} from 'router/routes';
import useLocalization from 'assets/lang';
import UsersIcon from 'assets/images/icons/users.icon';
import WatchlistIconComponent from 'assets/images/icons/watchlist.icon';
import CandlesIcon from 'assets/images/icons/candles.icon';
import ReplayIcon from 'assets/images/icons/replay.icon';
import TargetIcon from 'assets/images/icons/target.icon';
import DatabaseIcon from 'assets/images/icons/database.icon';
import JournalIcon from 'assets/images/icons/journal.icon';
import {useDockStyles} from './dock.style';
import {IDockItem} from './dock';

const ICON = {size: 24, stroke: 1.3};
const ITEMS: IDockItem[] = [
    {key: 'chart', labelKey: 'nav_chart', icon: <CandlesIcon {...ICON}/>, route: Routes.chart},
    {key: 'journal', labelKey: 'nav_journal', icon: <JournalIcon {...ICON}/>, route: Routes.journal},
    {key: 'data', labelKey: 'nav_data', icon: <DatabaseIcon {...ICON}/>, route: Routes.data, feature: 'data'},
    // Replay lives on the chart page: ?replay=1 opens it with the start chooser.
    {key: 'replay', labelKey: 'nav_replay', icon: <ReplayIcon {...ICON}/>, route: `${Routes.chart}?replay=1`, feature: 'replay'},
    {key: 'scenarios', labelKey: 'nav_scenarios', icon: <TargetIcon {...ICON}/>, feature: 'scenarios'},
];

// TradingView's right-hand icon column: the app's pages, the admin's access window; on pages without
// the chart's top bar (and on a phone) the account button too.
function DockComponent() {

    const translate = useLocalization();
    const classes = useDockStyles();
    const navigate = useNavigate();
    const {pathname} = useLocation();
    const mobile = useIsMobile();
    const {data: access} = useGetAccess();
    const isAdmin = access?.role === 'admin';
    // Members see only what an admin opened for them; the chart is always there.
    const items = useMemo(
        () => ITEMS.filter((item) => !item.feature || !!access?.features.includes(item.feature)),
        [access],
    );
    const [accessOpen, setAccessOpen] = useState(false);
    const handleAccessOpen = useCallback(() => setAccessOpen(true), []);
    const handleAccessClose = useCallback(() => setAccessOpen(false), []);

    const handleItemClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const {route} = event.currentTarget.dataset;
            if (route) {
                navigate(route);
            }
        },
        [navigate],
    );

    const onChart = pathname.startsWith(Routes.chart);
    const dispatch = useDispatch();
    const watchlistOpen = useStore('watchlistOpen');
    const handleWatchlist = useCallback(() => dispatch(setWatchlistOpen(!watchlistOpen)), [dispatch, watchlistOpen]);

    return (
        <nav className={classes.dock} aria-label={translate('app_name')}>
            {onChart && !mobile ? (
                <>
                    <Tooltip title={translate('watchlist')} placement='left'>
                        <button type='button' className={classNames(classes.item, {[classes.itemActive]: watchlistOpen})}
                                aria-label={translate('watchlist')} aria-pressed={watchlistOpen} onClick={handleWatchlist}>
                            <WatchlistIconComponent {...ICON}/>
                        </button>
                    </Tooltip>
                    <span className={classes.divider}/>
                </>
            ) : null}
            {items.map((item) => {
                const active = !!item.route && pathname.startsWith(item.route);
                const label = item.route ? translate(item.labelKey) : `${translate(item.labelKey)} · ${translate('soon')}`;
                return (
                    <Tooltip key={item.key} title={label} placement='left'>
                        <button
                            type='button'
                            className={classNames(classes.item, {[classes.itemActive]: active, [classes.itemSoon]: !item.route})}
                            aria-label={label}
                            aria-current={active ? 'page' : undefined}
                            aria-disabled={!item.route}
                            data-route={item.route}
                            onClick={handleItemClick}
                        >
                            {item.icon}
                            {!item.route ? <span className={classes.soonDot}/> : null}
                        </button>
                    </Tooltip>
                );
            })}
            <span className={classes.spacer}/>
            {isAdmin ? (
                <Tooltip title={translate('access_title')} placement='left'>
                    <button type='button' className={classes.item} aria-label={translate('access_title')} onClick={handleAccessOpen}>
                        <UsersIcon {...ICON}/>
                    </button>
                </Tooltip>
            ) : null}
            <AccessSettingsComponent open={accessOpen} onClose={handleAccessClose}/>
            {!onChart || mobile ? <span className={classes.profile}><ProfileMenuComponent/></span> : null}
        </nav>
    );
}

export default DockComponent;
