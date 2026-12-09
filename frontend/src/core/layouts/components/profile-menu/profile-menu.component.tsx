import {useCallback, useMemo} from 'react';
import {Dropdown, MenuProps} from 'antd';
import {useDispatch} from 'react-redux';
import {useStore} from 'store/store.config';
import {setLang} from 'store/store.reducer';
import {useGetAuthMe} from 'core/auth/auth.query';
import {useLogout} from 'core/auth/auth.mutation';
import useLocalization from 'assets/lang';
import {ILang} from 'assets/lang/lang';
import logo from 'assets/logo/logo-160.jpg';
import {useProfileMenuStyles} from './profile-menu.style';

// TradingView-like avatar colours; a user always gets the same one.
const AVATAR_COLORS = ['#2962FF', '#089981', '#F23645', '#FF9800', '#9C27B0', '#00BCD4', '#E91E63', '#7E57C2'];

// "Aykhan Aliyev" -> "AA", "aykhan" -> "A", no name -> the email's first letter.
const initialsOf = (name: string | null, email: string | null): string => {
    const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (words.length) {
        return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toLocaleUpperCase();
    }
    return (email ?? '?').trim().charAt(0).toLocaleUpperCase() || '?';
};

const colorOf = (key: string): string => {
    let h = 0;
    for (let i = 0; i < key.length; i++) {
        h = (h * 31 + key.charCodeAt(i)) >>> 0;
    }
    return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

const LANGS: {key: ILang; label: string}[] = [
    {key: 'az', label: 'Azərbaycan'},
    {key: 'en', label: 'English'},
    {key: 'ru', label: 'Русский'},
    {key: 'tr', label: 'Türkçe'},
];

// TradingView's round account button: who is signed in, language, sign out.
function ProfileMenuComponent() {

    const translate = useLocalization();
    const classes = useProfileMenuStyles();
    const dispatch = useDispatch();
    const lang = useStore('lang');
    const {data: auth} = useGetAuthMe();
    const logout = useLogout();
    const user = auth?.user ?? null;

    const handleClick = useCallback<NonNullable<MenuProps['onClick']>>(
        ({key}) => {
            if (key === 'logout') {
                logout.mutate();
            } else if (key.startsWith('lang:')) {
                dispatch(setLang(key.slice(5) as ILang));
            }
        },
        [logout, dispatch],
    );

    const menu = useMemo<MenuProps>(() => {
        const items: MenuProps['items'] = [];
        if (user) {
            items.push(
                {
                    key: 'who',
                    disabled: true,
                    label: (
                        <span className={classes.who}>
                            <span className={classes.whoName}>{user.name || user.email}</span>
                            {user.name && user.email ? <span className={classes.whoEmail}>{user.email}</span> : null}
                        </span>
                    ),
                },
                {type: 'divider'},
            );
        }
        items.push({
            key: 'lang',
            label: `${translate('language')}: ${LANGS.find((l) => l.key === lang)?.label ?? lang}`,
            children: LANGS.map((l) => ({key: `lang:${l.key}`, label: l.label})),
        });
        if (user) {
            items.push({type: 'divider'}, {key: 'logout', label: translate('logout'), danger: true});
        }
        return {items, onClick: handleClick, selectable: true, selectedKeys: [`lang:${lang}`]};
    }, [user, lang, translate, handleClick, classes]);

    const initials = user ? initialsOf(user.name, user.email) : '';

    return (
        <Dropdown menu={menu} trigger={['click']} placement='bottomLeft'>
            <button type='button' className={classes.button} aria-label={translate('account')}
                    title={user ? (user.name || user.email || '') : translate('account')}>
                {user ? (
                    <span className={classes.initial} style={{background: colorOf(user.email || user.name || '')}}
                          aria-hidden='true'>
                        {initials}
                    </span>
                ) : <img className={classes.avatar} src={logo} alt=''/>}
            </button>
        </Dropdown>
    );
}

export default ProfileMenuComponent;
