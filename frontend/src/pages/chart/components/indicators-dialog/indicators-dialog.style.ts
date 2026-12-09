import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint} from 'assets/styles/abstracts/mixins';

// TradingView's "Indicators, metrics and strategies": title, search line, sections left, names right.
export const useIndicatorsDialogStyles = createUseStyles({
    modal: {
        '& .ant-modal-content': {
            padding: 0,
            overflow: 'hidden',
            borderRadius: rem(20),          // TradingView's frosted dialog (measured)
            background: 'rgba(19, 19, 19, 0.85)',
            backdropFilter: 'blur(15px) saturate(0.75)',
            boxShadow: `inset 0 0 0 1px rgba(140, 140, 140, 0.1), 0 ${rem(8)} ${rem(32)} ${colors.shadow}`,
        },
        '& .ant-modal-header': {
            margin: 0,
            padding: [rem(17), rem(20)],
            background: 'transparent',
        },
        '& .ant-modal-title': {
            fontSize: rem(20),
            lineHeight: rem(28),
            fontWeight: sizes.weight600,
            color: colors.paneIcon,
        },
        '& .ant-modal-close': {
            top: rem(22),
            insetInlineEnd: rem(20),
            color: colors.paneIcon,
        },
    },
    search: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        margin: [rem(3), rem(20), 0],
        padding: [0, rem(10)],
        height: rem(40),
        border: `1px solid ${colors.border}`,
        borderRadius: rem(8),
        color: colors.paneIcon,
        '& input': {
            flex: 1,
            minWidth: 0,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            color: colors.paneIcon,
            fontSize: rem(16),
            '&::placeholder': {
                color: '#707070',
            },
        },
    },
    body: {
        display: 'grid',
        gridTemplateColumns: `${rem(230)} 1fr`,
        height: rem(530),
        maxHeight: 'calc(100vh - 220px)',
        [breakpoint(sizes.mobile)]: {
            gridTemplateColumns: '1fr',
            gridTemplateRows: 'auto 1fr',
        },
    },
    nav: {
        display: 'flex',
        flexDirection: 'column',
        gap: 0,
        padding: [rem(8), rem(10), rem(16), rem(20)],
        overflowY: 'auto',
        [breakpoint(sizes.mobile)]: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            padding: [0, rem(12), rem(8)],
        },
    },
    navTitle: {
        padding: [rem(7), 0, rem(7), rem(12)],
        fontSize: rem(11),
        fontWeight: 400,
        letterSpacing: '0.4px',
        textTransform: 'uppercase',
        color: colors.textMuted,
        [breakpoint(sizes.mobile)]: {
            display: 'none',
        },
    },
    navItem: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(12),
        height: rem(40),
        flexShrink: 0,
        padding: [0, rem(8)],
        border: 'none',
        borderRadius: rem(8),
        background: 'transparent',
        color: colors.paneIcon,
        fontSize: rem(14),
        textAlign: 'left',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        '&:hover': {
            background: colors.surfaceHover,
        },
        '&:focus-visible': {
            outline: 'none',
            background: colors.surfaceHover,
        },
    },
    navActive: {
        background: colors.paneActive,
        fontWeight: sizes.weight600,
        '&:hover': {
            background: colors.paneActive,
        },
    },
    list: {
        overflowY: 'auto',
        padding: [rem(8), rem(20), rem(12), rem(10)],
        [breakpoint(sizes.mobile)]: {
            padding: [0, rem(8), rem(12)],
        },
    },
    head: {
        display: 'grid',
        gridTemplateColumns: `${rem(28)} 1fr ${rem(110)}`,
        alignItems: 'center',
        height: rem(32),
        padding: [0, rem(16), 0, rem(4)],
        fontSize: rem(11),
        fontWeight: 400,
        letterSpacing: '0.4px',
        textTransform: 'uppercase',
        color: colors.textMuted,
        position: 'sticky',
        top: 0,
        zIndex: 1,
        background: '#131313',
    },
    row: {
        display: 'grid',
        gridTemplateColumns: `${rem(28)} 1fr ${rem(110)}`,
        alignItems: 'center',
        minHeight: rem(32),
        padding: [0, rem(16), 0, rem(4)],
        borderRadius: rem(8),
        color: colors.paneIcon,
        fontSize: rem(14),
        '&:hover $star': {
            opacity: 1,
        },
        cursor: 'pointer',
        '&:hover': {
            background: colors.surfaceHover,
        },
        '&:focus-visible': {
            outline: 'none',
            background: colors.surfaceHover,
        },
    },
    name: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
    },
    count: {
        minWidth: rem(18),
        height: rem(18),
        padding: [0, rem(5)],
        borderRadius: rem(9),
        background: colors.accent,
        color: colors.white,
        fontSize: rem(11),
        lineHeight: rem(18),
        textAlign: 'center',
    },
    // Not VIP: ZEN is shown, greyed, with a gold VIP badge.
    rowLocked: {
        cursor: 'not-allowed',
        '& $name': {
            color: colors.textMuted,
        },
    },
    vip: {
        padding: [rem(1), rem(6)],
        borderRadius: rem(4),
        background: '#F2C45C',
        color: colors.ink,
        fontSize: rem(10),
        fontWeight: 700,
        letterSpacing: '0.06em',
    },
    author: {
        color: colors.cyan,
        fontSize: sizes.small,
        whiteSpace: 'nowrap',
    },
    star: {
        display: 'grid',
        placeItems: 'center',
        width: rem(24),
        height: rem(24),
        padding: 0,
        border: 'none',
        borderRadius: rem(4),
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        opacity: 0,              // TradingView: the star shows on hover, stays once starred
        outline: 'none',
        '&:hover, &:focus-visible': {
            color: colors.text,
            opacity: 1,
        },
    },
    starOn: {
        opacity: 1,
        color: '#FFCA3B',
        '&:hover, &:focus-visible': {
            color: '#FFCA3B',
        },
    },
    group: {
        padding: [rem(14), rem(4), rem(6)],
        fontSize: rem(11),
        fontWeight: 400,
        letterSpacing: '0.4px',
        textTransform: 'uppercase',
        color: colors.textMuted,
    },
    empty: {
        padding: [rem(40), rem(16)],
        color: colors.textMuted,
        textAlign: 'center',
    },
}, {name: 'IndicatorsDialog'});
