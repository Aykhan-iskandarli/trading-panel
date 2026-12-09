import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {POPUP_LINE, POPUP_SELECTED, tvPopup} from 'assets/styles/abstracts/popup';

const PILL_BG = '#2A2A2A';

const control = {
    height: rem(sizes.touchTarget),
    display: 'inline-flex',
    alignItems: 'center',
    gap: rem(6),
    border: 'none',
    borderRadius: rem(4),
    background: 'transparent',
    color: colors.text,
    cursor: 'pointer',
    flexShrink: 0,
    '&:disabled': {
        opacity: 0.6,
    },
};

export const useMobileToolbarStyles = createUseStyles({
    bar: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        padding: [rem(6), rem(8)],
        background: colors.surface,
        borderRadius: rem(4),
    },
    // TradingView's app: a 36px dark grey capsule, its parts split by thin lines.
    pill: {
        height: rem(36),
        minWidth: 0,
        display: 'flex',
        alignItems: 'center',
        borderRadius: rem(18),
        background: PILL_BG,
        overflow: 'hidden',
    },
    pillLine: {
        width: 1,
        height: rem(18),
        background: 'rgba(255, 255, 255, 0.14)',
        flexShrink: 0,
    },
    pillPart: {
        ...control,
        height: '100%',
        padding: [0, rem(12)],
        borderRadius: 0,
        fontSize: sizes.text,
        fontWeight: sizes.weight500,
        '&:active': {
            background: 'rgba(255, 255, 255, 0.08)',
        },
    },
    pillIcon: {
        padding: [0, rem(10), 0, rem(8)],
    },
    round: {
        ...control,
        width: rem(36),
        height: rem(36),
        justifyContent: 'center',
        borderRadius: '50%',
        background: PILL_BG,
    },
    roundOn: {
        background: colors.white,
        color: colors.ink,
    },
    symbol: {
        ...control,
        height: '100%',
        minWidth: 0,
        padding: [0, rem(12), 0, rem(16)],
        borderRadius: 0,
        '&:active': {
            background: 'rgba(255, 255, 255, 0.08)',
        },
    },
    symbolName: {
        fontSize: sizes.text,
        fontWeight: sizes.weight600,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
    },
    chevron: {
        color: colors.textDim,
        flexShrink: 0,
    },
    button: {
        ...control,
        padding: [0, rem(10)],
        fontSize: sizes.small + 1,
        fontWeight: sizes.weight600,
    },
    tf: {
        fontWeight: sizes.weight500,
    },
    icon: {
        width: rem(sizes.touchTarget),
        padding: 0,
        justifyContent: 'center',
        color: colors.text,
    },
    iconOn: {
        color: colors.white,
        background: colors.paneActive,
    },
    splitList: {
        display: 'grid',
        gap: rem(6),
    },
    splitOption: {
        height: rem(48),
        display: 'flex',
        alignItems: 'center',
        gap: rem(12),
        padding: [0, rem(14)],
        border: 'none',
        borderRadius: rem(8),
        background: 'rgba(255, 255, 255, 0.05)',
        color: colors.text,
        fontSize: sizes.text,
        fontWeight: sizes.weight500,
        textAlign: 'left',
        cursor: 'pointer',
    },
    splitOne: {
        width: rem(18),
        height: rem(18),
        margin: rem(1),
        border: '2px solid currentColor',
        borderRadius: rem(4),
    },
    zen: {
        color: colors.textMuted,
        fontSize: sizes.small,
    },
    zenAlert: {
        color: colors.warning,
        borderColor: colors.warning,
    },
    spacer: {
        flex: 1,
    },
    spin: {
        animation: '$spin 0.8s linear infinite',
    },
    '@keyframes spin': {
        from: {transform: 'rotate(0deg)'},
        to: {transform: 'rotate(360deg)'},
    },
    // A bottom sheet as TradingView's phone app: the frosted grey of its menus, 16px top corners,
    // a quiet 16px title, at most three quarters of the screen (the list scrolls).
    sheet: {
        '& .ant-drawer-content-wrapper': {
            boxShadow: 'none',
        },
        '& .ant-drawer-content': {
            ...tvPopup(),
            borderRadius: [rem(16), rem(16), 0, 0],
        },
        '& .ant-drawer-header': {
            padding: [rem(14), rem(16), rem(10)],
            borderBottom: `1px solid ${POPUP_LINE}`,
        },
        '& .ant-drawer-title': {
            fontSize: rem(16),
            fontWeight: sizes.weight600,
            color: colors.white,
        },
        '& .ant-drawer-close': {
            color: colors.paneIcon,
        },
        '& .ant-drawer-body': {
            maxHeight: '75vh',
            overflowY: 'auto',
            padding: [rem(8), rem(10)],
            paddingBottom: 'calc(16px + env(safe-area-inset-bottom))',
        },
    },
    tfOn: {
        background: `${POPUP_SELECTED} !important`,
        color: `${colors.ink} !important`,
    },
}, {name: 'MobileToolbar'});
