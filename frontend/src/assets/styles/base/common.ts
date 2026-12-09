import colors from '../abstracts/color';
import {rem} from '../abstracts/functions';
import {reducedMotion} from '../abstracts/mixins';
import {POPUP_HOVER, POPUP_LINE, POPUP_SELECTED, tvPopup} from '../abstracts/popup';

const common = {
    '@global': {
        '*, *::before, *::after': {
            boxSizing: 'border-box',
        },
        'html, body, #root': {
            height: '100%',
            margin: 0,
        },
        body: {
            background: colors.gap,
            color: colors.text,
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
            overflow: 'hidden',
        },
        '::selection': {
            background: colors.accentSoft,
        },
        ':focus-visible': {
            outline: `2px solid ${colors.cyan}`,
            outlineOffset: 2,
        },
        // Every dropdown menu and select list: TradingView's frosted grey popup (see abstracts/popup).
        '.ant-dropdown .ant-dropdown-menu, .ant-dropdown-menu-submenu .ant-dropdown-menu, .ant-select-dropdown': {
            // antd's own rules carry an extra hashed class: !important wins over them
            ...Object.fromEntries(Object.entries(tvPopup()).map(([k, v]) => [k, `${v} !important`])),
            padding: `${rem(6)} !important`,
        },
        '.ant-dropdown .ant-dropdown-menu .ant-dropdown-menu-item, .ant-dropdown-menu-submenu-title': {
            minHeight: rem(32),
            padding: `${rem(5)} ${rem(12)} !important`,
            borderRadius: `${rem(6)} !important`,
            fontSize: rem(14),
            color: '#DBDBDB',
            '&:hover': {
                background: `${POPUP_HOVER} !important`,
            },
        },
        '.ant-dropdown .ant-dropdown-menu .ant-dropdown-menu-item-selected': {
            background: `${POPUP_SELECTED} !important`,
            color: `${colors.ink} !important`,
            '& svg': {
                color: colors.ink,
            },
        },
        '.ant-dropdown .ant-dropdown-menu .ant-dropdown-menu-item-group-title': {
            padding: `${rem(8)} ${rem(12)} ${rem(4)}`,
            fontSize: rem(11),
            letterSpacing: '0.4px',
            textTransform: 'uppercase',
            color: colors.textMuted,
        },
        '.ant-dropdown .ant-dropdown-menu .ant-dropdown-menu-item-divider': {
            margin: `${rem(6)} ${rem(-6)}`,
            background: POPUP_LINE,
        },
        '.ant-select-dropdown .ant-select-item': {
            borderRadius: rem(6),
            '&.ant-select-item-option-active:not(.ant-select-item-option-selected)': {
                background: POPUP_HOVER,
            },
        },
        // TradingView's scroll bar: no arrows, no track, a slim rounded thumb that brightens on hover.
        // (Chrome drops these as soon as an element sets the standard scrollbar-width, so nothing should.)
        '::-webkit-scrollbar': {
            width: rem(10),
            height: rem(10),
            background: 'transparent',
        },
        '::-webkit-scrollbar-button': {
            display: 'none',
        },
        '::-webkit-scrollbar-track, ::-webkit-scrollbar-corner': {
            background: 'transparent',
        },
        '::-webkit-scrollbar-thumb': {
            background: colors.borderStrong,
            border: '3px solid transparent',
            backgroundClip: 'padding-box',
            borderRadius: rem(10),
        },
        '::-webkit-scrollbar-thumb:hover': {
            background: '#5D5D5D',
            border: '2px solid transparent',
            backgroundClip: 'padding-box',
        },
        [reducedMotion]: {
            '*, *::before, *::after': {
                animationDuration: '0.01ms !important',
                transitionDuration: '0.01ms !important',
            },
        },
    },
};

export default common;
