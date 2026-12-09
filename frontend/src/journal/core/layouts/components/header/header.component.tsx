import {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Dropdown, MenuProps, Select} from 'antd';
import {useDispatch} from 'react-redux';
import {useStore} from 'journal/store/store.config';
import {removeProfile, setLeftMenu, setLocale, setMobileMenuOpen} from 'journal/store/store.reducer';
import {Routes} from 'journal/router/routes';
import {activeSessions} from 'journal/core/helpers/sessions';
import ButtonComponent from 'journal/core/shared/button/button.component';
import useLocalization from 'journal/assets/lang';
import {ILang} from 'journal/assets/lang/lang';
import MenuIcon from 'journal/assets/images/icons/menu.icon';
import PlusIcon from 'journal/assets/images/icons/plus.icon';
import UsersIcon from 'journal/assets/images/icons/users.icon';
import ClockIcon from 'journal/assets/images/icons/clock.icon';
import './header.style.scss';

function HeaderComponent() {

    const translate = useLocalization();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const languages = useStore('languages');
    const locale = useStore('locale');
    const leftMenu = useStore('leftMenu');
    const mobileMenuOpen = useStore('mobileMenuOpen');
    const profile = useStore('profile');

    const [now, setNow] = useState<Date>(new Date());

    useEffect(() => {
        const interval = window.setInterval(() => setNow(new Date()), 30000);
        return () => window.clearInterval(interval);
    }, []);

    const currentLang = (locale?.lang_key ?? 'az') as ILang;
    const sessions = useMemo(() => activeSessions(now), [now]);

    const handleChangeLang = useCallback(
        (value: ILang) => {
            dispatch(setLocale(value));
        },
        [dispatch],
    );

    const handleToggleMenu = useCallback(
        () => {
            if (window.matchMedia('(max-width: 768px)').matches) {
                dispatch(setMobileMenuOpen(!mobileMenuOpen));
                return;
            }
            dispatch(setLeftMenu(!leftMenu));
        },
        [dispatch, leftMenu, mobileMenuOpen],
    );

    const handleAddTrade = useCallback(
        () => {
            navigate(`${Routes.trades}?new=1`);
        },
        [navigate],
    );

    const handleAccountClick = useCallback(
        ({key}: {key: string}) => {
            if (key === 'logout') {
                dispatch(removeProfile());
                return;
            }
            navigate(Routes.settings);
        },
        [dispatch, navigate],
    );

    const langOptions = useMemo(
        () => languages.map((item) => ({value: item.key, label: item.value})),
        [languages],
    );

    const accountItems: MenuProps['items'] = useMemo(
        () => [
            {
                type: 'group',
                label: profile?.name ?? '',
                children: [
                    {key: 'settings', label: translate('account_settings')},
                    {key: 'logout', label: translate('logout'), danger: true},
                ],
            },
        ],
        [profile, translate],
    );

    return (
        <header className='header'>
            <button
                type='button'
                className='header__icon-button'
                onClick={handleToggleMenu}
                aria-label={translate('toggle_menu')}
            >
                <MenuIcon size={18}/>
            </button>

            <div className='header__sessions'>
                <ClockIcon size={14}/>
                {sessions.length
                    ? sessions.map((session) => (
                        <span key={session} className={`header__session header__session--${session}`}>
                            <span className='header__session-dot'/>
                            {translate(`session_${session}`)}
                        </span>
                    ))
                    : <span className='header__session header__session--closed'>{translate('session_closed')}</span>
                }
            </div>

            <div className='header__right'>
                <Select
                    className='header__lang'
                    value={currentLang}
                    options={langOptions}
                    onChange={handleChangeLang}
                    aria-label={translate('settings_language')}
                />
                <ButtonComponent type='primary' gradient icon={<PlusIcon size={16}/>} onClick={handleAddTrade} className='header__add'>
                    <span className='header__add-label'>{translate('header_add_trade')}</span>
                </ButtonComponent>
                <Dropdown
                    menu={{items: accountItems, onClick: handleAccountClick}}
                    trigger={['click']}
                    placement='bottomRight'
                >
                    <button type='button' className='header__icon-button' aria-label={translate('account_settings')}>
                        <UsersIcon size={17}/>
                    </button>
                </Dropdown>
            </div>
        </header>
    );
}

export default HeaderComponent;
