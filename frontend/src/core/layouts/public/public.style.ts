import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, reducedMotion} from 'assets/styles/abstracts/mixins';

export const usePublicLayoutStyles = createUseStyles({
    '@keyframes ambientDrift': {
        '0%': {transform: 'translate3d(0, 0, 0) scale(1)'},
        '50%': {transform: 'translate3d(4%, 3%, 0) scale(1.08)'},
        '100%': {transform: 'translate3d(0, 0, 0) scale(1)'},
    },
    shell: {
        position: 'relative',
        height: '100%',
        display: 'flex',
        overflow: 'hidden',
        background: colors.ink,
    },
    // Two slow, blurred colour fields behind everything: depth without noise.
    ambient: {
        position: 'absolute',
        inset: '-20%',
        pointerEvents: 'none',
        background: [
            `radial-gradient(40% 35% at 15% 10%, ${colors.accentSoft} 0%, transparent 70%)`,
            `radial-gradient(35% 30% at 85% 90%, ${colors.cyanSoft} 0%, transparent 70%)`,
        ].join(', '),
        filter: 'blur(20px)',
        animation: '$ambientDrift 28s ease-in-out infinite',
        [reducedMotion]: {
            animation: 'none',
        },
    },
    main: {
        position: 'relative',
        flex: 1,
        minWidth: 0,
        padding: [rem(8), rem(8), rem(8), 0],
        [breakpoint(sizes.mobile)]: {
            padding: [rem(8), rem(8), rem(76), rem(8)],
        },
    },
    attribution: {
        position: 'absolute',
        right: rem(18),
        bottom: rem(4),
        fontSize: sizes.tiny - 1,
        color: colors.textDim,
        '& a': {
            color: colors.textMuted,
            textDecoration: 'none',
        },
        '& a:hover': {
            color: colors.text,
        },
        [breakpoint(sizes.mobile)]: {
            display: 'none',
        },
    },
}, {name: 'PublicLayout'});
