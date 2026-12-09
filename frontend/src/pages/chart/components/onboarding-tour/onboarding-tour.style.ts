import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import {rem} from 'assets/styles/abstracts/functions';

const MASK = 'rgba(3, 6, 14, 0.76)';

export const useOnboardingTourStyles = createUseStyles({
    root: {
        position: 'fixed',
        inset: 0,
        zIndex: 2100,
    },
    // No element (welcome / last card): the whole screen is dimmed.
    mask: {
        position: 'absolute',
        inset: 0,
        background: MASK,
    },
    // The element stays lit; everything around it is dimmed by the huge shadow.
    spot: {
        position: 'absolute',
        borderRadius: rem(14),
        boxShadow: `0 0 0 200vmax ${MASK}`,
        pointerEvents: 'none',
    },
    spotBorder: {
        position: 'absolute',
        inset: 0,
        borderRadius: 'inherit',
        border: '2px solid var(--tour-color)',
        boxShadow: '0 0 18px var(--tour-color), inset 0 0 14px var(--tour-glow)',
        animation: '$breathe 1.8s ease-in-out infinite',
    },
    // Two rings that keep spreading out from the element.
    ring: {
        position: 'absolute',
        inset: 0,
        borderRadius: 'inherit',
        border: '2px solid var(--tour-color)',
        animation: '$ripple 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite',
    },
    ringLate: {
        animationDelay: '1.1s',
    },
    beacon: {
        position: 'absolute',
        top: rem(-7),
        right: rem(-7),
        width: rem(14),
        height: rem(14),
        borderRadius: '50%',
        background: 'var(--tour-color)',
        boxShadow: '0 0 12px var(--tour-color)',
        '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background: 'var(--tour-color)',
            animation: '$ping 1.4s ease-out infinite',
        },
    },
    card: {
        position: 'absolute',
        width: rem(340),
        maxWidth: 'calc(100vw - 24px)',
        padding: [rem(16), rem(18), rem(14)],
        borderRadius: rem(16),
        background: colors.surfaceRaised,
        border: '1px solid var(--tour-color)',
        boxShadow: '0 18px 50px rgba(0, 0, 0, 0.55), 0 0 30px var(--tour-glow)',
        color: colors.text,
    },
    head: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        marginBottom: rem(8),
    },
    count: {
        padding: [rem(2), rem(8)],
        borderRadius: rem(999),
        background: 'var(--tour-glow)',
        color: 'var(--tour-color)',
        fontSize: rem(11),
        fontWeight: 700,
        fontFamily: fonts.mono,
        whiteSpace: 'nowrap',
        flexShrink: 0,
    },
    title: {
        margin: 0,
        fontSize: rem(15),
        fontWeight: 700,
        lineHeight: 1.3,
    },
    text: {
        margin: 0,
        color: colors.textMuted,
        fontSize: rem(13),
        lineHeight: 1.55,
        whiteSpace: 'pre-line',
    },
    progress: {
        display: 'flex',
        gap: rem(4),
        margin: [rem(14), 0, rem(12)],
    },
    dot: {
        flex: 1,
        height: rem(3),
        borderRadius: rem(2),
        background: colors.border,
        transition: 'background 0.25s',
    },
    dotOn: {
        background: 'var(--tour-color)',
    },
    actions: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
    },
    skip: {
        marginRight: 'auto',
        padding: 0,
        border: 0,
        background: 'none',
        color: colors.textDim,
        fontSize: rem(12),
        cursor: 'pointer',
        '&:hover': {
            color: colors.textMuted,
        },
    },
    keys: {
        marginTop: rem(10),
        color: colors.textDim,
        fontSize: rem(11),
    },
    '@keyframes breathe': {
        '0%, 100%': {opacity: 1},
        '50%': {opacity: 0.55},
    },
    '@keyframes ripple': {
        '0%': {transform: 'scale(1)', opacity: 0.85},
        '100%': {transform: 'scale(1.35)', opacity: 0},
    },
    '@keyframes ping': {
        '0%': {transform: 'scale(1)', opacity: 0.8},
        '100%': {transform: 'scale(2.6)', opacity: 0},
    },
});
