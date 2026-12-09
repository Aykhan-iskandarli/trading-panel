import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useSnipOverlayStyles = createUseStyles({
    root: {
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        cursor: 'crosshair',
        userSelect: 'none',
        background: 'rgba(0, 0, 0, 0.45)',
    },
    rooted: {
        background: 'transparent',
    },
    // The chosen part stays clear; everything around it is dimmed by the huge shadow.
    selection: {
        position: 'absolute',
        border: `1px solid ${colors.white}`,
        boxShadow: '0 0 0 100vmax rgba(0, 0, 0, 0.45)',
        outline: `1px dashed ${colors.accent}`,
        outlineOffset: -1,
    },
    size: {
        position: 'absolute',
        top: rem(-22),
        left: 0,
        padding: [rem(1), rem(6)],
        borderRadius: rem(4),
        background: colors.surfaceRaised,
        color: colors.text,
        fontSize: sizes.tiny,
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
    },
    hint: {
        position: 'absolute',
        top: rem(16),
        left: '50%',
        transform: 'translateX(-50%)',
        padding: [rem(8), rem(14)],
        borderRadius: rem(8),
        background: colors.surfaceRaised,
        border: `1px solid ${colors.borderStrong}`,
        color: colors.text,
        fontSize: sizes.small,
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
    },
    bar: {
        position: 'absolute',
        display: 'flex',
        gap: rem(6),
        padding: rem(6),
        borderRadius: rem(8),
        background: colors.surfaceRaised,
        border: `1px solid ${colors.borderStrong}`,
        boxShadow: `0 8px 24px ${colors.shadow}`,
        cursor: 'default',
    },
    action: {
        height: rem(30),
        padding: [0, rem(12)],
        borderRadius: rem(6),
        border: `1px solid ${colors.borderStrong}`,
        background: 'transparent',
        color: colors.text,
        fontSize: sizes.small,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        '&:hover, &:focus-visible': {
            background: colors.surfaceHover,
            outline: 'none',
        },
    },
    primary: {
        background: colors.accent,
        borderColor: colors.accent,
        '&:hover, &:focus-visible': {
            background: colors.accent,
            filter: 'brightness(1.1)',
        },
    },
}, {name: 'SnipOverlay'});
