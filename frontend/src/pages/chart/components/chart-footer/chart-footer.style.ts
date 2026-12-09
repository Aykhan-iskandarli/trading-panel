import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';
import {transition} from 'assets/styles/abstracts/mixins';

export const useChartFooterStyles = createUseStyles({
    footer: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(2),
        flexShrink: 0,
        height: rem(38),           // TradingView's bottom bar
        marginTop: rem(-3),        // 1px under the charts on TradingView (the page's gap is 4px)
        padding: [0, rem(6)],
        background: colors.surface,
        borderRadius: rem(4),
        overflowX: 'auto',
        scrollbarWidth: 'none',
    },
    button: {
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
        height: rem(34),
        padding: [0, rem(6)],
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        color: colors.paneIcon,
        fontSize: rem(14),
        fontWeight: 400,
        cursor: 'pointer',
        transition: transition('background, color', 0.1),
        '&:hover': {
            background: colors.surfaceHover,
            color: colors.paneIcon,
        },
        '&:focus-visible': {
            outline: 'none',
            background: colors.surfaceHover,
        },
    },
    clock: {
        fontVariantNumeric: 'tabular-nums',
    },
    calendar: {
        width: 280,
    },
    spacer: {
        flex: 1,
    },
    on: {
        color: colors.white,
        background: colors.paneActive,
        '&:hover': {
            color: colors.white,
            background: colors.paneActive,
        },
    },
    divider: {
        width: 1,
        height: rem(20),
        margin: [0, rem(4)],
        background: colors.border,
        flexShrink: 0,
    },
}, {name: 'ChartFooter'});
