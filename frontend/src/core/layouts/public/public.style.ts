import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint} from 'assets/styles/abstracts/mixins';

export const usePublicLayoutStyles = createUseStyles({
    shell: {
        position: 'relative',
        height: '100%',
        display: 'flex',
        overflow: 'hidden',
        background: colors.gap,
    },
    main: {
        position: 'relative',
        flex: 1,
        minWidth: 0,
        // TradingView: the panels reach the window's edges; only the right rail keeps a gap (the watchlist closes it).
        padding: [0, rem(4), 0, 0],
        [breakpoint(sizes.mobile)]: {
            padding: [rem(4), rem(4), rem(56), rem(4)],
        },
    },
    mainFull: {
        padding: 0,
        [breakpoint(sizes.mobile)]: {
            padding: rem(4),
        },
    },
}, {name: 'PublicLayout'});
