import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

const BUY = '#2962FF';   // TradingView's buy blue
const SELL = '#F23645';
const FIELD = '#1E1E1E'; // TradingView's dark field / block background

// TradingView's order panel (dark theme), docked on the right of the charts, between them and the side rail.
export const useOrderTicketStyles = createUseStyles({
    '@keyframes ticketIn': {
        from: {transform: `translateX(${rem(24)})`, opacity: 0},
        to: {transform: 'none', opacity: 1},
    },
    panel: {
        position: 'fixed',
        top: rem(46),
        right: rem(52),
        bottom: rem(4),
        width: rem(300),
        zIndex: 30,
        display: 'flex',
        flexDirection: 'column',
        background: colors.ink,
        border: `1px solid ${colors.border}`,
        borderRadius: rem(6),
        color: colors.text,
        fontSize: rem(14),
        animation: '$ticketIn 0.14s ease-out',
    },
    head: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: [rem(12), rem(12), rem(8), rem(16)],
    },
    symbol: {
        display: 'flex',
        flexDirection: 'column',
        fontSize: rem(16),
        fontWeight: sizes.weight600,
        color: colors.white,
        '& small': {
            fontSize: rem(11),
            fontWeight: 400,
            color: colors.textMuted,
        },
    },
    close: {
        display: 'grid',
        placeItems: 'center',
        width: rem(28),
        height: rem(28),
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        color: colors.paneIcon,
        cursor: 'pointer',
        '&:hover': {
            background: colors.paneHover,
            color: colors.white,
        },
    },
    body: {
        flex: 1,
        overflowY: 'auto',
        padding: [0, rem(16)],
    },
    confirm: {
        marginBottom: rem(8),
        fontSize: rem(12),
        color: colors.textMuted,
    },
    sides: {
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: rem(2),
        marginBottom: rem(10),
    },
    side: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: rem(2),
        padding: [rem(8), rem(12)],
        border: 'none',
        borderRadius: [rem(8), 0, 0, rem(8)],
        background: FIELD,
        color: colors.text,
        cursor: 'pointer',
        fontSize: rem(14),
        textAlign: 'left',
        fontVariantNumeric: 'tabular-nums',
        '& b': {
            fontSize: rem(16),
            fontWeight: 400,
        },
        '&:hover': {
            background: '#2A2A2A',
        },
    },
    sideRight: {
        alignItems: 'flex-end',
        borderRadius: [0, rem(8), rem(8), 0],
    },
    sell: {
        background: `${SELL} !important`,
        color: colors.white,
    },
    buy: {
        background: `${BUY} !important`,
        color: colors.white,
    },
    spread: {
        position: 'absolute',
        left: '50%',
        bottom: rem(8),
        transform: 'translateX(-50%)',
        padding: [rem(1), rem(6)],
        borderRadius: rem(4),
        background: colors.ink,
        fontSize: rem(11),
        color: colors.text,
        pointerEvents: 'none',
    },
    tabs: {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        marginBottom: rem(16),
        borderBottom: `1px solid ${colors.border}`,
    },
    tab: {
        height: rem(34),
        border: 'none',
        borderBottom: '3px solid transparent',
        background: 'transparent',
        color: colors.text,
        fontSize: rem(14),
        cursor: 'pointer',
        '&:hover': {
            color: colors.white,
        },
    },
    tabOn: {
        borderBottomColor: colors.white,
        color: colors.white,
    },
    field: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(6),
        marginBottom: rem(14),
    },
    label: {
        fontSize: rem(14),
        color: colors.textMuted,
    },
    input: {
        width: '100%',
        height: rem(40),
        borderRadius: rem(8),
        background: colors.ink,
        '& input': {
            height: rem(38),
            fontSize: rem(14),
        },
    },
    info: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(6),
        marginBottom: rem(16),
        padding: [rem(10), rem(12)],
        borderRadius: rem(8),
        background: FIELD,
        fontSize: rem(13),
        color: colors.textMuted,
        '& span': {
            display: 'flex',
            justifyContent: 'space-between',
            gap: rem(8),
        },
        '& b': {
            fontWeight: 400,
            color: colors.text,
            fontVariantNumeric: 'tabular-nums',
        },
    },
    profit: {
        color: `${colors.bull} !important`,
    },
    loss: {
        color: `${colors.bear} !important`,
    },
    exitsHead: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        marginBottom: rem(12),
        padding: 0,
        border: 'none',
        background: 'transparent',
        color: colors.white,
        fontSize: rem(16),
        fontWeight: sizes.weight600,
        cursor: 'pointer',
    },
    foot: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(8),
        padding: [rem(12), rem(16), rem(14)],
    },
    submit: {
        width: '100%',
        height: rem(48),
        border: 'none',
        borderRadius: rem(8),
        fontSize: rem(16),
        fontWeight: sizes.weight600,
        cursor: 'pointer',
        '&:disabled': {
            background: '#2A2A2A !important',
            color: `${colors.textMuted} !important`,
            cursor: 'default',
        },
    },
    submitBuy: {
        background: BUY,
        color: colors.white,
    },
    submitSell: {
        background: SELL,
        color: colors.white,
    },
    instant: {
        fontSize: rem(12),
        color: colors.textMuted,
    },
}, {name: 'OrderTicket'});
