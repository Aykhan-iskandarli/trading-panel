import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';

// TradingView's watchlist (dark theme values read from its page): 300px, 31px rows, #222 lines.
export const useWatchlistStyles = createUseStyles({
    panel: {
        width: rem(300),
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        background: colors.pane,
        borderRadius: [rem(4), 0, 0, 0],
        // TradingView: the watchlist and the right icon column are one block, a 1px line between them
        // (the page's 4px right padding is taken back here).
        marginRight: rem(-4),
        borderRight: `1px solid ${colors.paneLine}`,
        color: colors.paneIcon,
        fontSize: rem(14),
        overflow: 'hidden',
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        height: rem(48),
        padding: [0, rem(16)],
        fontWeight: 600,
        flexShrink: 0,
    },
    columns: {
        display: 'grid',
        gridTemplateColumns: '92px minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1fr)',
        columnGap: rem(6),
        alignItems: 'center',
        height: rem(27),
        padding: [0, rem(12), 0, rem(16)],
        color: colors.textMuted,
        fontSize: rem(13),
        flexShrink: 0,
        '& > span:not(:first-child)': {
            textAlign: 'right',
        },
    },
    list: {
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
    },
    section: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(6),
        width: '100%',
        height: rem(30),
        padding: [0, rem(16)],
        border: 'none',
        background: 'transparent',
        color: colors.textMuted,
        fontSize: rem(11),
        fontWeight: 600,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        cursor: 'pointer',
        '& svg': {
            transition: 'transform 0.15s',
        },
    },
    sectionClosed: {
        '& svg': {
            transform: 'rotate(-90deg)',
        },
    },
    row: {
        display: 'grid',
        gridTemplateColumns: '92px minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, 1fr)',
        columnGap: rem(6),
        alignItems: 'center',
        width: '100%',
        height: rem(31),
        padding: [0, rem(12), 0, rem(16)],
        border: 'none',
        borderBottom: `1px solid ${colors.gap}`,
        background: 'transparent',
        color: colors.paneIcon,
        fontSize: rem(13),
        fontVariantNumeric: 'tabular-nums',
        textAlign: 'right',
        cursor: 'pointer',
        '& > span': {
            overflow: 'hidden',
            whiteSpace: 'nowrap',
        },
        '&:hover': {
            background: colors.paneHover,
        },
    },
    rowOn: {
        background: colors.accentSoft,
        '&:hover': {
            background: colors.accentSoft,
        },
    },
    symbol: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        minWidth: 0,
        textAlign: 'left',
        '& span:last-child': {
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
        },
    },
    logo: {
        display: 'grid',
        placeItems: 'center',
        width: rem(18),
        height: rem(18),
        flexShrink: 0,
        borderRadius: '50%',
        color: colors.white,
        fontSize: rem(10),
        fontWeight: 700,
    },
    up: {
        color: colors.bull,
    },
    down: {
        color: colors.bear,
    },
    details: {
        flexShrink: 0,
        padding: [rem(14), rem(16), rem(18)],
        borderTop: `1px solid ${colors.paneLine}`,
    },
    detailsTitle: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        fontSize: rem(16),
        fontWeight: 600,
    },
    detailsName: {
        marginTop: rem(10),
        fontSize: rem(13),
    },
    detailsKind: {
        marginTop: rem(2),
        color: colors.textMuted,
        fontSize: rem(12),
    },
    price: {
        marginTop: rem(14),
        fontSize: rem(28),
        fontWeight: 600,
        fontVariantNumeric: 'tabular-nums',
        lineHeight: 1.1,
        '& small': {
            marginLeft: rem(4),
            fontSize: rem(12),
            fontWeight: 400,
            color: colors.paneIcon,
        },
    },
    change: {
        marginTop: rem(4),
        fontSize: rem(16),
        fontWeight: 600,
        fontVariantNumeric: 'tabular-nums',
        '& span + span': {
            marginLeft: rem(8),
        },
    },
    status: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(6),
        marginTop: rem(6),
        fontSize: rem(13),
        color: colors.bull,
        '&::before': {
            content: '""',
            width: rem(7),
            height: rem(7),
            borderRadius: '50%',
            background: 'currentColor',
        },
    },
    statusOff: {
        color: colors.textMuted,
    },
}, {name: 'Watchlist'});
