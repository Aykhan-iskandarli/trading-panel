import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useDrawingEditorStyles = createUseStyles({
    editor: {
        position: 'absolute',
        top: rem(34),
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 6,
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: rem(4),
        maxWidth: 'calc(100% - 90px)',
        padding: [rem(4), rem(6)],
        background: colors.surfaceRaised,
        border: `1px solid ${colors.borderStrong}`,
        borderRadius: rem(10),
        boxShadow: `0 8px 30px ${colors.shadow}`,
    },
    title: {
        padding: [0, rem(6)],
        fontSize: sizes.tiny,
        fontWeight: sizes.weight600,
        color: colors.textMuted,
        whiteSpace: 'nowrap',
    },
    sep: {
        width: 1,
        height: rem(20),
        margin: [0, rem(2)],
        background: colors.border,
    },
    swatch: {
        width: rem(22),
        height: rem(22),
        padding: 0,
        border: `2px solid ${colors.surfaceRaised}`,
        borderRadius: '50%',
        cursor: 'pointer',
        boxShadow: `0 0 0 1px ${colors.borderStrong}`,
    },
    swatchActive: {
        boxShadow: `0 0 0 2px ${colors.text}`,
    },
    icon: {
        display: 'grid',
        placeItems: 'center',
        minWidth: rem(28),
        height: rem(28),
        padding: [0, rem(5)],
        border: 'none',
        borderRadius: rem(7),
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        fontSize: sizes.tiny,
        '&:hover': {
            background: colors.surfaceHover,
            color: colors.text,
        },
    },
    iconActive: {
        background: colors.accentSoft,
        color: colors.text,
    },
    danger: {
        '&:hover': {
            background: colors.bearSoft,
            color: colors.bear,
        },
    },
    widthLine: {
        display: 'block',
        width: rem(16),
        background: 'currentColor',
        borderRadius: 2,
    },
    styleLine: {
        display: 'block',
        width: rem(18),
        borderTop: '2px solid currentColor',
    },
    input: {
        width: rem(170),
    },
}, {name: 'DrawingEditor'});
