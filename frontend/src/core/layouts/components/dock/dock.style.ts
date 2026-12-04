import {createUseStyles} from 'react-jss';
import colors, {gradients} from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

export const useDockStyles = createUseStyles({
    dock: {
        width: rem(sizes.dockWidth - 16),
        margin: rem(8),
        padding: [rem(14), 0],
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: rem(6),
        background: colors.glass,
        backdropFilter: 'blur(18px)',
        border: `1px solid ${colors.border}`,
        borderRadius: rem(20),
        boxShadow: `0 10px 40px ${colors.shadow}`,
        zIndex: 10,
        [breakpoint(sizes.mobile)]: {
            position: 'fixed',
            left: rem(8),
            right: rem(8),
            bottom: rem(8),
            width: 'auto',
            margin: 0,
            padding: [rem(6), rem(10)],
            flexDirection: 'row',
            justifyContent: 'space-around',
        },
    },
    logo: {
        width: rem(38),
        height: rem(38),
        marginBottom: rem(10),
        borderRadius: rem(12),
        display: 'grid',
        placeItems: 'center',
        background: gradients.accent,
        color: colors.ink,
        fontFamily: fonts.mono,
        fontWeight: sizes.weight700,
        fontSize: sizes.large,
        boxShadow: `0 6px 24px ${colors.accentSoft}`,
        [breakpoint(sizes.mobile)]: {
            display: 'none',
        },
    },
    nav: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(6),
        [breakpoint(sizes.mobile)]: {
            flexDirection: 'row',
        },
    },
    item: {
        position: 'relative',
        width: rem(sizes.touchTarget + 4),
        height: rem(sizes.touchTarget + 4),
        display: 'grid',
        placeItems: 'center',
        border: 0,
        borderRadius: rem(12),
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        transition: transition('color', 0.18),
        '&:hover': {
            color: colors.text,
        },
    },
    itemSoon: {
        cursor: 'not-allowed',
        color: colors.textDim,
        '&:hover': {
            color: colors.textDim,
        },
    },
    itemActive: {
        color: colors.text,
    },
    // Slides between items (framer-motion layoutId).
    activeBg: {
        position: 'absolute',
        inset: 0,
        borderRadius: rem(12),
        background: colors.accentSoft,
        border: `1px solid ${colors.borderStrong}`,
        boxShadow: `inset 0 0 18px ${colors.accentSoft}`,
    },
    iconWrap: {
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
    },
    soonDot: {
        position: 'absolute',
        top: rem(8),
        right: rem(8),
        width: rem(6),
        height: rem(6),
        borderRadius: '50%',
        background: colors.warning,
        opacity: 0.7,
    },
    spacer: {
        flex: 1,
        [breakpoint(sizes.mobile)]: {
            display: 'none',
        },
    },
    lang: {
        fontFamily: fonts.mono,
        fontSize: sizes.tiny,
        fontWeight: sizes.weight600,
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
    },
}, {name: 'Dock'});
