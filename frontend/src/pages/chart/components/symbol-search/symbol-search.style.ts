import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

// Badge colours per category: gold metals, cyan indices, violet forex, bitcoin orange crypto.
export const KIND_COLORS: Record<string, string> = {
    metal: '#F7C948',
    futures: '#F59E0B',
    index: colors.cyan,
    forex: colors.accent,
    crypto: '#F7931A',
};

export const useSymbolSearchStyles = createUseStyles({
    // TradingView's Symbol Search (measured): an 840px frosted card with 20px corners, no title,
    // a big search line, round chips, two-line results.
    modal: {
        '& .ant-modal-content': {
            padding: 0,
            overflow: 'hidden',
            borderRadius: rem(20),
            background: 'rgba(19, 19, 19, 0.85)',
            backdropFilter: 'blur(15px) saturate(0.75)',
            boxShadow: `inset 0 0 0 1px rgba(140, 140, 140, 0.1), 0 ${rem(8)} ${rem(32)} ${colors.shadow}`,
        },
    },
    searchWrap: {
        padding: [rem(16), rem(20), rem(4)],
    },
    search: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        height: rem(40),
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
    clear: {
        padding: [rem(4), 0],
        border: 'none',
        background: 'none',
        color: '#707070',
        fontSize: rem(14),
        cursor: 'pointer',
        '&:hover': {
            color: colors.paneIcon,
        },
    },
    match: {
        color: colors.cyan,
    },
    kind: {
        marginLeft: rem(8),
        padding: [0, rem(4)],
        borderRadius: rem(2),
        background: colors.paneActive,
        fontSize: rem(9),
        fontWeight: sizes.weight600,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        color: colors.paneIcon,
        verticalAlign: 'middle',
    },
    chips: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: rem(4),
        padding: [rem(12), rem(20), rem(8)],
    },
    chip: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(6),
        height: rem(28),
        padding: [0, rem(11)],
        borderRadius: rem(14),
        border: 'none',
        background: colors.surfaceHover,
        color: colors.paneIcon,
        fontSize: rem(14),
        cursor: 'pointer',
        transition: transition(),
        '&:hover': {
            background: colors.paneActive,
        },
        '&:focus-visible': {
            outline: 'none',
            background: colors.paneActive,
        },
    },
    chipActive: {
        background: '#F2F2F2',
        color: colors.ink,
        '&:hover, &:focus-visible': {
            color: colors.ink,
            background: '#F2F2F2',
        },
        '& $chipCount': {
            color: colors.surfaceHover,
        },
    },
    chipCount: {
        fontSize: sizes.tiny,
        color: colors.textDim,
    },
    list: {
        height: rem(540),
        maxHeight: '62vh',
        minHeight: rem(220),
        overflowY: 'auto',
        padding: [rem(6), 0],
    },
    groupTitle: {
        position: 'sticky',
        top: 0,
        zIndex: 1,
        display: 'flex',
        justifyContent: 'space-between',
        padding: [rem(8), rem(20), rem(6)],
        background: '#131313',
        fontSize: sizes.tiny,
        fontWeight: sizes.weight600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: colors.textDim,
    },
    row: {
        display: 'grid',
        gridTemplateColumns: `${rem(32)} minmax(0, 1fr) auto ${rem(64)} ${rem(110)} ${rem(28)}`,
        alignItems: 'center',
        gap: rem(12),
        width: '100%',
        minHeight: rem(58),
        padding: [rem(8), rem(20)],
        border: 'none',
        borderLeft: '2px solid transparent',
        '&:hover $star': {
            opacity: 1,
        },
        background: 'transparent',
        color: colors.text,
        textAlign: 'left',
        cursor: 'pointer',
    },
    rowActive: {
        background: colors.surfaceHover,
    },
    rowCurrent: {
        borderLeftColor: colors.accent,
        '& $symbol': {
            color: colors.white,
        },
    },
    badge: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: rem(32),
        height: rem(32),
        borderRadius: '50%',
        fontSize: rem(14),
        fontWeight: sizes.weight700,
        color: colors.ink,
    },
    names: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(2),
        minWidth: 0,
    },
    symbolLine: {
        display: 'flex',
        alignItems: 'baseline',
        gap: rem(8),
    },
    symbol: {
        fontSize: rem(14),
        lineHeight: rem(24),
        color: colors.text,
    },
    exchange: {
        fontSize: rem(14),
        color: colors.paneIcon,
        textAlign: 'right',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
    },
    name: {
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        fontSize: rem(13),
        lineHeight: rem(18),
        color: colors.paneIcon,
    },
    partners: {
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        fontSize: sizes.tiny,
        color: colors.textDim,
    },
    price: {
        fontSize: sizes.small + 1,
        fontVariantNumeric: 'tabular-nums',
        color: colors.text,
        textAlign: 'right',
    },
    noData: {
        fontSize: sizes.tiny,
        color: colors.textDim,
        textAlign: 'right',
    },
    change: {
        justifySelf: 'end',
        fontSize: rem(13),
        fontVariantNumeric: 'tabular-nums',
        textAlign: 'right',
        color: colors.textMuted,
    },
    up: {
        color: colors.bull,
    },
    down: {
        color: colors.bear,
    },
    star: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: rem(28),
        height: rem(28),
        border: 'none',
        borderRadius: rem(4),
        background: 'transparent',
        color: colors.textDim,
        opacity: 0,
        cursor: 'pointer',
        transition: transition(),
        '&:hover': {
            color: colors.warning,
            background: colors.surfaceRaised,
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.accent}`,
            opacity: 1,
        },
    },
    starOn: {
        color: colors.warning,
        opacity: 1,
    },
    empty: {
        padding: [rem(40), rem(18)],
        textAlign: 'center',
        color: colors.textMuted,
        fontSize: sizes.small + 1,
    },
    footer: {
        [breakpoint(sizes.mobile)]: {
            display: 'none',   // keyboard hints mean nothing on a phone
        },
        display: 'flex',
        gap: rem(16),
        padding: [rem(10), rem(18)],
        borderTop: `1px solid ${colors.border}`,
        fontSize: sizes.tiny,
        color: colors.textDim,
        '& kbd': {
            padding: [rem(1), rem(5)],
            marginRight: rem(4),
            borderRadius: rem(4),
            border: `1px solid ${colors.borderStrong}`,
            fontFamily: 'inherit',
            color: colors.textMuted,
        },
    },
});
