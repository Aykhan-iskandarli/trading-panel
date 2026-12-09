import {createUseStyles} from 'react-jss';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import colors from 'assets/styles/abstracts/color';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

export const useChartStyles = createUseStyles({
    page: {
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: rem(4),
        paddingBottom: 0,
        [breakpoint(sizes.mobile)]: {
            gap: rem(6),
            paddingBottom: 0,
        },
    },
    pageFull: {
        gap: 0,
        paddingBottom: 0,
    },
    // Full screen: the compact toolbar over the top middle of the charts, hidden until wanted.
    quickbar: {
        position: 'absolute',
        top: rem(6),
        left: 0,
        right: 0,
        zIndex: 20,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        opacity: 0,
        transform: `translateY(${rem(-8)})`,
        transition: transition('opacity, transform', 0.18),
        '& > *': {
            maxWidth: 'calc(100% - 24px)',
        },
    },
    quickbarShown: {
        opacity: 1,
        transform: 'none',
        '& > *': {
            pointerEvents: 'auto',
        },
    },
    workspace: {
        position: 'relative',
        flex: 1,
        minHeight: 0,
        display: 'flex',
        gap: rem(4),
        [breakpoint(sizes.mobile)]: {
            flexDirection: 'column',
        },
    },
    grid: {
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: 'grid',
        gap: rem(4),
        gridTemplateColumns: '1fr',
        gridAutoRows: 'minmax(0, 1fr)',
    },
    // A divider column between each two charts; --cols comes from the chart widths (helpers/split).
    split: {
        columnGap: 0,
        gridTemplateColumns: 'var(--cols)',
        [breakpoint(sizes.breakpoint)]: {
            columnGap: rem(8),
            gridTemplateColumns: '1fr',
        },
    },
    dragging: {
        userSelect: 'none',
        cursor: 'col-resize',
        '& canvas': {
            cursor: 'col-resize !important',
        },
    },
    cell: {
        minWidth: 0,
        minHeight: 0,
    },
    splitter: {
        position: 'relative',
        zIndex: 3,
        cursor: 'col-resize',
        touchAction: 'none',
        outline: 'none',
        // The gap is 2px; the grab area reaches 4px into each chart.
        '&::before': {
            content: '""',
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: rem(-4),
            right: rem(-4),
        },
        '&::after': {
            content: '""',
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: '50%',
            width: rem(2),
            transform: 'translateX(-50%)',
            background: 'transparent',
            transition: transition('background, width'),
        },
        '&:hover::after, &:focus-visible::after': {
            background: colors.paneIconDim,
        },
        [breakpoint(sizes.breakpoint)]: {
            display: 'none',
        },
    },
    splitterActive: {
        '&::after': {
            width: rem(4),
            background: colors.paneIcon,
        },
    },
    pageState: {
        position: 'relative',
        flex: 1,
    },
}, {name: 'ChartPage'});
