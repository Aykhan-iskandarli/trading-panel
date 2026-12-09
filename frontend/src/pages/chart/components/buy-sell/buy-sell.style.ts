import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';

const BUY = '#2962FF';   // TradingView's buy blue
const SELL = '#F23645';

// TradingView's sell / buy buttons under the legend: 34px, filled red / blue, white text, radius 6.
export const useBuySellStyles = createUseStyles({
    row: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        marginTop: rem(4),
        pointerEvents: 'auto',
    },
    button: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: rem(79),
        height: rem(34),
        padding: [0, rem(10), rem(2)],
        border: 'none',
        borderRadius: rem(6),
        color: colors.white,
        fontSize: rem(13),
        lineHeight: rem(15),
        fontVariantNumeric: 'tabular-nums',
        cursor: 'pointer',
        outline: 'none',
        '&:disabled': {
            opacity: 0.5,
            cursor: 'default',
        },
        '& sup': {
            fontSize: rem(9),
            verticalAlign: 'top',
            lineHeight: rem(11),
        },
    },
    sell: {
        background: SELL,
        '&:hover:not(:disabled), &:focus-visible': {
            background: '#D12A39',
        },
    },
    buy: {
        background: BUY,
        '&:hover:not(:disabled), &:focus-visible': {
            background: '#1E53E5',
        },
    },
    side: {
        fontSize: rem(10),
        lineHeight: rem(12),
        textTransform: 'uppercase',
    },
    spread: {
        fontSize: rem(10),
        lineHeight: rem(10),
        color: colors.text,
    },
}, {name: 'BuySell'});
