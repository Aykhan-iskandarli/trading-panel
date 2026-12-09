import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';
import {transition} from 'assets/styles/abstracts/mixins';

const HEIGHT = 38;   // the bar (TradingView: 38)
const BUTTON = 34;   // buttons inside it: TradingView's 38px button with its 2px inset hover

// One thin flat row: text buttons with a grey hover, thin dividers between the sections.
export const useChartToolbarStyles = createUseStyles({
    toolbar: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(2),
        minHeight: rem(HEIGHT),
        padding: [rem(2), rem(4)],
        background: colors.surface,
        borderRadius: rem(4),
        overflowX: 'auto',
        overflowY: 'hidden',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': {
            display: 'none',
        },
    },
    // Full screen: the same row as a small panel over the charts.
    floating: {
        border: `1px solid ${colors.border}`,
        boxShadow: `0 8px 24px ${colors.shadow}`,
    },
    button: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: rem(6),
        flexShrink: 0,
        height: rem(BUTTON),
        padding: [0, rem(8), 0, rem(4)],
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        color: colors.paneIcon,
        fontSize: rem(14),
        fontWeight: 400,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        transition: transition('background, color', 0.1),
        '&:hover:not(:disabled)': {
            background: colors.surfaceHover,
            color: colors.paneIcon,
        },
        '&:focus-visible': {
            outline: 'none',
            background: colors.surfaceHover,
        },
        '&:disabled': {
            opacity: 0.4,
            cursor: 'default',
        },
    },
    // A switch that is on: white, as TradingView's monochrome dark theme (no blue in the chrome).
    buttonOn: {
        color: colors.white,
        '&:hover:not(:disabled)': {
            color: colors.white,
        },
    },
    icon: {
        width: rem(BUTTON),
        padding: 0,
    },
    text: {
        maxWidth: rem(180),
        overflow: 'hidden',
        textOverflow: 'ellipsis',
    },
    // Labels next to an icon (Indicators, Replay): dropped on narrow screens, the icon stays.
    textWide: {
        '@media (max-width: 1280px)': {
            display: 'none',
        },
    },
    chevron: {
        color: colors.textMuted,
        marginLeft: rem(-2),
    },
    // The symbol in a grey pill, as on TradingView (#303030, #464646 on hover, 28px high).
    symbol: {
        gap: rem(6),
        height: rem(28),
        padding: [0, rem(12), 0, rem(10)],
        margin: [0, rem(4), 0, rem(2)],
        borderRadius: rem(14),
        background: colors.paneActive,
        fontWeight: 600,
        '&:hover:not(:disabled), &:focus-visible': {
            background: '#464646',
        },
        '& svg': {
            color: colors.textMuted,
        },
    },
    intervals: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(2),             // TradingView keeps a hairline gap: a hovered and the active button never touch
        flexShrink: 0,
    },
    // TradingView's interval buttons: 10px each side of the text (a 1h button is 37px wide).
    interval: {
        minWidth: rem(26),
        padding: [0, rem(10)],
    },
    // The ⌄ after the intervals that opens every interval (seconds included).
    intervalMore: {
        width: rem(24),
        color: colors.textMuted,
    },
    intervalOn: {
        color: colors.paneIcon,
        background: colors.paneActive,
        '&:hover:not(:disabled)': {
            color: colors.paneIcon,
            background: colors.paneActive,
        },
    },
    fx: {
        fontStyle: 'italic',
        fontWeight: 700,
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: rem(16),
        lineHeight: 1,
    },
    help: {
        fontSize: rem(15),
        fontWeight: 700,
        color: colors.textMuted,
    },
    divider: {
        width: 1,
        height: rem(20),
        margin: [0, rem(4)],
        background: colors.border,
        flexShrink: 0,
    },
    spacer: {
        flex: 1,
        minWidth: rem(8),
    },
    // Layout menu: "N charts" with a small picture of the columns (TradingView's layout icons).
    layoutItem: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(10),
        '& svg': {
            flexShrink: 0,
            opacity: 0.85,
        },
    },
}, {name: 'ChartToolbar'});
