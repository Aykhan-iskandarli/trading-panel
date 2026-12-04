import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {reducedMotion} from 'assets/styles/abstracts/mixins';

export const useLiveCardStyles = createUseStyles({
    '@keyframes liveCardPulse': {
        '0%': {boxShadow: `0 0 0 0 ${colors.bull}`},
        '70%': {boxShadow: '0 0 0 6px transparent'},
        '100%': {boxShadow: '0 0 0 0 transparent'},
    },
    grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: rem(16),
    },
    item: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: rem(6),
    },
    label: {
        fontSize: sizes.small,
        color: colors.textMuted,
    },
    state: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(8),
        padding: [rem(5), rem(12)],
        borderRadius: rem(20),
        fontSize: sizes.small + 1,
        fontWeight: sizes.weight500,
    },
    dot: {
        width: rem(8),
        height: rem(8),
        borderRadius: '50%',
        background: 'currentColor',
    },
    ok: {
        background: colors.bullSoft,
        color: colors.bull,
        '& $dot': {
            animation: '$liveCardPulse 1.6s ease-out infinite',
            [reducedMotion]: {
                animation: 'none',
            },
        },
    },
    idle: {
        background: colors.surfaceHover,
        color: colors.textMuted,
    },
    wait: {
        background: colors.surfaceHover,
        color: colors.warning,
    },
    bad: {
        background: colors.bearSoft,
        color: colors.bear,
    },
    sub: {
        fontSize: sizes.small,
        color: colors.textDim,
    },
    error: {
        fontSize: sizes.small,
        color: colors.bear,
        wordBreak: 'break-word',
    },
    note: {
        marginTop: rem(12),
        fontSize: sizes.small,
        color: colors.textDim,
    },
}, {name: 'LiveCard'});
