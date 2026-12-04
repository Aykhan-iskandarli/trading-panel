import {createUseStyles} from 'react-jss';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint} from 'assets/styles/abstracts/mixins';

export const useChartStyles = createUseStyles({
    page: {
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: rem(8),
        paddingBottom: rem(16),
    },
    workspace: {
        position: 'relative',
        flex: 1,
        minHeight: 0,
        display: 'flex',
        gap: rem(8),
        [breakpoint(sizes.mobile)]: {
            flexDirection: 'column',
        },
    },
    grid: {
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: 'grid',
        gap: rem(8),
        gridTemplateColumns: '1fr',
        gridAutoRows: 'minmax(0, 1fr)',
    },
    split: {
        gridTemplateColumns: '1fr 1fr',
        [breakpoint(sizes.breakpoint)]: {
            gridTemplateColumns: '1fr',
        },
    },
    cell: {
        minWidth: 0,
        minHeight: 0,
    },
    pageState: {
        position: 'relative',
        flex: 1,
    },
}, {name: 'ChartPage'});
