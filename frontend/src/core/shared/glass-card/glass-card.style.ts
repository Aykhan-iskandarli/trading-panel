import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useGlassCardStyles = createUseStyles({
    card: {
        position: 'relative',
        background: colors.glass,
        backdropFilter: 'blur(18px)',
        border: `1px solid ${colors.border}`,
        borderRadius: rem(sizes.radius + 2),
        boxShadow: `0 10px 40px ${colors.shadow}`,
        overflow: 'hidden',
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        padding: [rem(14), rem(18), rem(10)],
        '& h2': {
            fontSize: sizes.base,
        },
    },
    icon: {
        width: rem(30),
        height: rem(30),
        display: 'grid',
        placeItems: 'center',
        borderRadius: rem(9),
        background: colors.accentSoft,
        color: colors.text,
        flexShrink: 0,
    },
    extra: {
        marginLeft: 'auto',
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
    },
    body: {
        padding: [0, rem(18), rem(18)],
    },
}, {name: 'GlassCard'});
