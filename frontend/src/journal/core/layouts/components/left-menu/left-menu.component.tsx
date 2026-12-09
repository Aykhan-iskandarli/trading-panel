import {useCallback, useMemo} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {useStore} from 'journal/store/store.config';
import {Routes} from 'journal/router/routes';
import {computeStats} from 'journal/core/helpers/trade-stats';
import LogoComponent from 'journal/core/shared/logo/logo.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import {useGetTrades} from 'journal/pages/trades/actions/trades.query';
import useLocalization from 'journal/assets/lang';
import DashboardIcon from 'journal/assets/images/icons/dashboard.icon';
import TrendingUpIcon from 'journal/assets/images/icons/trending-up.icon';
import CalendarIcon from 'journal/assets/images/icons/calendar.icon';
import SlidersIcon from 'journal/assets/images/icons/sliders.icon';
import ChevronRightIcon from 'journal/assets/images/icons/chevron-right.icon';
import {ILeftMenu, IMenuItem} from './left-menu.d';
import './left-menu.style.scss';

const menuItems: IMenuItem[] = [
    {key: 'dashboard', path: Routes.dashboard, labelKey: 'menu_dashboard', icon: <DashboardIcon/>},
    {key: 'trades', path: Routes.trades, labelKey: 'menu_trades', icon: <TrendingUpIcon/>},
    {key: 'calendar', path: Routes.calendar, labelKey: 'menu_calendar', icon: <CalendarIcon/>},
    {key: 'settings', path: Routes.settings, labelKey: 'menu_settings', icon: <SlidersIcon/>},
];

function LeftMenuComponent({isOpen, mobileOpen, onNavigate}: ILeftMenu) {

    const translate = useLocalization();
    const navigate = useNavigate();
    const {pathname} = useLocation();
    const profile = useStore('profile');
    const {data: trades} = useGetTrades();

    const streak = useMemo(() => computeStats(trades ?? []).streak, [trades]);

    const rootClasses = classNames({
        'left-menu': true,
        'left-menu--closed': !isOpen,
        'left-menu--mobile-open': mobileOpen,
    });

    const handleNavigate = useCallback(
        (path: string) => {
            navigate(path);
            onNavigate();
        },
        [navigate, onNavigate],
    );

    const handleBrandClick = useCallback(
        () => {
            navigate(Routes.dashboard);
        },
        [navigate],
    );

    const handleProfileClick = useCallback(
        () => {
            handleNavigate(Routes.settings);
        },
        [handleNavigate],
    );

    const streakText = streak.type === 'win'
        ? translate('dashboard_streak_win', {count: streak.count})
        : streak.type === 'loss'
            ? translate('dashboard_streak_loss', {count: streak.count})
            : translate('dashboard_streak_none');

    return (
        <nav className={rootClasses} aria-label={translate('navigation')}>
            <button type='button' className='left-menu__brand' onClick={handleBrandClick}>
                <span className='left-menu__logo'>
                    <LogoComponent size={38}/>
                </span>
                <span className='left-menu__brand-text'>
                    <span className='left-menu__brand-name'>{translate('app_name')}</span>
                    <span className='left-menu__brand-sub'>{translate('app_subtitle')}</span>
                </span>
            </button>

            <div className='left-menu__label'>{translate('navigation')}</div>

            <div className='left-menu__nav'>
                {menuItems.map((item) => {
                    const active = pathname === item.path;
                    const itemClasses = classNames({
                        'left-menu__item': true,
                        'left-menu__item--active': active,
                    });

                    return (
                        <button
                            key={item.key}
                            type='button'
                            className={itemClasses}
                            onClick={() => handleNavigate(item.path)}
                            aria-current={active ? 'page' : undefined}
                            title={isOpen ? undefined : translate(item.labelKey)}
                        >
                            {active
                                ? (
                                    <motion.span
                                        layoutId='left-menu-active'
                                        className='left-menu__item-indicator'
                                        transition={{type: 'spring', stiffness: 380, damping: 32}}
                                    />
                                )
                                : null
                            }
                            <span className='left-menu__item-left'>
                                <span className='left-menu__item-icon'>{item.icon}</span>
                                <span className='left-menu__item-label'>{translate(item.labelKey)}</span>
                            </span>
                            {active
                                ? <span className='left-menu__item-arrow'><ChevronRightIcon size={16}/></span>
                                : null
                            }
                        </button>
                    );
                })}
            </div>

            {profile
                ? (
                    <button type='button' className='left-menu__profile' onClick={handleProfileClick}>
                        <span className='left-menu__profile-avatar'>
                            <MascotComponent gender={profile.gender} size={46} label={translate('mascot_label')}/>
                        </span>
                        <span className='left-menu__profile-text'>
                            <span className='left-menu__profile-name'>{profile.name}</span>
                            <span className={`left-menu__profile-status left-menu__profile-status--${streak.type ?? 'none'}`}>
                                <span className='left-menu__profile-dot'/>
                                {streakText}
                            </span>
                        </span>
                    </button>
                )
                : null
            }
        </nav>
    );
}

export default LeftMenuComponent;
