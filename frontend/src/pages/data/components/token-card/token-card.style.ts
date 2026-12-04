import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {reducedMotion} from 'assets/styles/abstracts/mixins';

export const useTokenCardStyles = createUseStyles({
    '@keyframes tokenPulse': {
        '0%, 100%': {boxShadow: `0 0 0 0 ${colors.bullSoft}`},
        '50%': {boxShadow: `0 0 0 6px transparent`},
    },
    status: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(8),
        padding: [rem(6), rem(12)],
        borderRadius: rem(20),
        fontSize: sizes.small + 1,
        fontWeight: sizes.weight500,
    },
    ok: {
        background: colors.bullSoft,
        color: colors.bull,
    },
    offline: {
        background: colors.surfaceHover,
        color: colors.warning,
    },
    missing: {
        background: colors.bearSoft,
        color: colors.bear,
    },
    dot: {
        width: rem(8),
        height: rem(8),
        borderRadius: '50%',
        background: 'currentColor',
        animation: '$tokenPulse 2s ease-in-out infinite',
        [reducedMotion]: {
            animation: 'none',
        },
    },
    form: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        gap: rem(10),
        marginTop: rem(12),
    },
    field: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(5),
        flex: '1 1 260px',
        '& label': {
            fontSize: sizes.small,
            color: colors.textMuted,
        },
    },
    note: {
        marginTop: rem(10),
        fontSize: sizes.small,
        color: colors.textDim,
    },
}, {name: 'TokenCard'});
