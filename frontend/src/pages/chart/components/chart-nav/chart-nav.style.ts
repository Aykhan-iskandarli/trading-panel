import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';
import {transition} from 'assets/styles/abstracts/mixins';

// TradingView's chart navigation: round buttons over the lower middle of the chart, shown while the
// pointer is near the bottom.
export const useChartNavStyles = createUseStyles({
    nav: {
        position: 'absolute',
        bottom: rem(64),
        zIndex: 3,
        display: 'flex',
        alignItems: 'center',
        gap: rem(4),
        transform: 'translateX(-50%)',
        opacity: 0,
        pointerEvents: 'none',
        transition: transition('opacity', 0.15),
    },
    shown: {
        opacity: 1,
        pointerEvents: 'auto',
    },
    button: {
        display: 'grid',
        placeItems: 'center',
        width: rem(28),
        height: rem(28),
        padding: 0,
        border: 'none',
        borderRadius: '50%',
        background: 'rgba(42, 42, 42, 0.85)',
        color: colors.paneIcon,
        cursor: 'pointer',
        outline: 'none',
        '&:hover, &:focus-visible': {
            background: '#464646',
            color: colors.white,
        },
    },
    gap: {
        width: rem(6),
    },
}, {name: 'ChartNav'});
