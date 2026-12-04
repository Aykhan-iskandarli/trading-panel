import {MouseEvent, useCallback, useMemo} from 'react';
import {Dropdown, MenuProps, Tooltip} from 'antd';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {useDispatch} from 'react-redux';
import {useLocation, useNavigate} from 'react-router-dom';
import {useStore} from 'store/store.config';
import {setLang} from 'store/store.reducer';
import {Routes} from 'router/routes';
import useLocalization from 'assets/lang';
import {ILang} from 'assets/lang/lang';
import CandlesIcon from 'assets/images/icons/candles.icon';
import ReplayIcon from 'assets/images/icons/replay.icon';
import TargetIcon from 'assets/images/icons/target.icon';
import GlobeIcon from 'assets/images/icons/globe.icon';
import DatabaseIcon from 'assets/images/icons/database.icon';
import {useDockStyles} from './dock.style';
import {IDockItem} from './dock';

const ITEMS: IDockItem[] = [
    {key: 'chart', labelKey: 'nav_chart', icon: <CandlesIcon size={21}/>, route: Routes.chart},
    {key: 'data', labelKey: 'nav_data', icon: <DatabaseIcon size={21}/>, route: Routes.data},
    // Replay lives on the chart page: ?replay=1 opens it with the start chooser.
    {key: 'replay', labelKey: 'nav_replay', icon: <ReplayIcon size={21}/>, route: `${Routes.chart}?replay=1`},
    {key: 'scenarios', labelKey: 'nav_scenarios', icon: <TargetIcon size={21}/>},
];

const LANGS: {key: ILang; label: string}[] = [
    {key: 'az', label: 'Azərbaycan'},
    {key: 'en', label: 'English'},
    {key: 'ru', label: 'Русский'},
];

function DockComponent() {

    const translate = useLocalization();
    const classes = useDockStyles();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const {pathname} = useLocation();
    const lang = useStore('lang');

    const handleItemClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const {route} = event.currentTarget.dataset;
            if (route) {
                navigate(route);
            }
        },
        [navigate],
    );

    const handleLangChange = useCallback<NonNullable<MenuProps['onClick']>>(
        ({key}) => {
            dispatch(setLang(key as ILang));
        },
        [dispatch],
    );

    const langMenu = useMemo<MenuProps>(
        () => ({
            items: LANGS.map((l) => ({key: l.key, label: l.label})),
            selectable: true,
            selectedKeys: [lang],
            onClick: handleLangChange,
        }),
        [lang, handleLangChange],
    );

    return (
        <nav className={classes.dock} aria-label={translate('app_name')}>
            <div className={classes.logo} aria-hidden='true'>Z</div>
            <div className={classes.nav}>
                {ITEMS.map((item) => {
                    const active = !!item.route && pathname.startsWith(item.route);
                    const label = item.route ? translate(item.labelKey) : `${translate(item.labelKey)} · ${translate('soon')}`;
                    return (
                        <Tooltip key={item.key} title={label} placement='right'>
                            <motion.button
                                type='button'
                                className={classNames(classes.item, {
                                    [classes.itemActive]: active,
                                    [classes.itemSoon]: !item.route,
                                })}
                                aria-label={label}
                                aria-current={active ? 'page' : undefined}
                                aria-disabled={!item.route}
                                data-route={item.route}
                                onClick={handleItemClick}
                                whileHover={item.route ? {scale: 1.06} : undefined}
                                whileTap={item.route ? {scale: 0.94} : undefined}
                            >
                                {active
                                    ? <motion.span layoutId='dock-active' className={classes.activeBg}
                                                   transition={{type: 'spring', stiffness: 420, damping: 34}}/>
                                    : null}
                                <span className={classes.iconWrap}>{item.icon}</span>
                                {!item.route ? <span className={classes.soonDot}/> : null}
                            </motion.button>
                        </Tooltip>
                    );
                })}
            </div>
            <div className={classes.spacer}/>
            <Dropdown menu={langMenu} placement='topLeft' trigger={['click']}>
                <Tooltip title={translate('language')} placement='right'>
                    <button type='button' className={classes.item} aria-label={translate('language')}>
                        <span className={classes.iconWrap}>
                            <GlobeIcon size={19}/>
                            <span className={classes.lang}>{lang}</span>
                        </span>
                    </button>
                </Tooltip>
            </Dropdown>
        </nav>
    );
}

export default DockComponent;
