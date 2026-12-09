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
        gap: rem(2),
        maxWidth: 'calc(100% - 90px)',
        padding: rem(3),
        background: colors.surfaceRaised,
        borderRadius: rem(6),
        boxShadow: `0 2px 12px ${colors.shadow}, 0 0 0 1px ${colors.border}`,
    },
    // Dragged by the user: placed in px from the panel's top-left, no centring.
    moved: {
        transform: 'none !important',
    },
    grip: {
        display: 'grid',
        placeItems: 'center',
        width: rem(18),
        height: rem(28),
        borderRadius: rem(6),
        color: colors.textDim,
        cursor: 'grab',
        touchAction: 'none',
        userSelect: 'none',
        '&:hover': {
            color: colors.text,
            background: colors.surfaceHover,
        },
        '&:active': {
            cursor: 'grabbing',
        },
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
        borderRadius: rem(4),
        cursor: 'pointer',
        boxShadow: `0 0 0 1px ${colors.borderStrong}`,
    },
    swatchActive: {
        boxShadow: `0 0 0 2px ${colors.text}`,
    },
    icon: {
        display: 'grid',
        placeItems: 'center',
        minWidth: rem(30),
        height: rem(30),
        padding: [0, rem(5)],
        border: 'none',
        borderRadius: rem(4),
        background: 'transparent',
        color: colors.text,
        cursor: 'pointer',
        fontSize: sizes.tiny,
        '&:hover': {
            background: colors.surfaceHover,
            color: colors.text,
        },
    },
    iconActive: {
        background: colors.surfaceHover,
        color: colors.accent,
    },
    iconText: {
        gridAutoFlow: 'column',
        gap: rem(6),
        fontSize: rem(12),
    },
    // Colour button: a pen with the current colour under it.
    pen: {
        display: 'grid',
        justifyItems: 'center',
        gap: rem(1),
    },
    penColor: {
        width: rem(16),
        height: rem(3),
        borderRadius: 1,
    },
    palette: {
        display: 'grid',
        gap: rem(10),
    },
    swatches: {
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: rem(6),
    },
    list: {
        display: 'grid',
        minWidth: rem(120),
        margin: [rem(-6), rem(-8)],
    },
    listItem: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(12),
        height: rem(32),
        padding: [0, rem(12)],
        border: 'none',
        borderRadius: rem(4),
        background: 'transparent',
        color: colors.text,
        fontSize: rem(13),
        cursor: 'pointer',
        textAlign: 'left',
        '&:hover': {
            background: colors.surfaceHover,
        },
    },
    listItemOn: {
        background: colors.surfaceHover,
        color: colors.white,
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
    trade: {
        height: rem(24),
        marginLeft: rem(6),
        padding: [0, rem(10)],
        borderRadius: rem(6),
        border: `1px solid ${colors.accent}`,
        background: colors.accentSoft,
        color: colors.text,
        fontSize: sizes.tiny,
        fontWeight: sizes.weight600,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        '&:hover': {
            background: colors.accent,
        },
    },
}, {name: 'DrawingEditor'});
