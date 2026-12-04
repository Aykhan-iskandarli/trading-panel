import {createUseStyles} from 'react-jss';
import colors, {gradients} from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint} from 'assets/styles/abstracts/mixins';

export const useDataStyles = createUseStyles({
    page: {
        height: '100%',
        overflowY: 'auto',
        padding: [rem(6), rem(4), rem(28)],
    },
    inner: {
        maxWidth: rem(1180),
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: rem(12),
    },
    hero: {
        padding: [rem(10), rem(4), rem(4)],
        '& h1': {
            fontSize: sizes.title + 4,
            background: gradients.accent,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            display: 'inline-block',
        },
        '& p': {
            marginTop: rem(4),
            color: colors.textMuted,
        },
    },
    top: {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: rem(12),
        [breakpoint(sizes.breakpoint)]: {
            gridTemplateColumns: 'minmax(0, 1fr)',
        },
    },
}, {name: 'DataPage'});
