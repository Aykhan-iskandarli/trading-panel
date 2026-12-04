import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

export const useDrawingToolbarStyles = createUseStyles({
    bar: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: rem(2),
        padding: [rem(6), rem(4)],
        background: colors.glass,
        backdropFilter: 'blur(18px)',
        border: `1px solid ${colors.border}`,
        borderRadius: rem(sizes.radius),
        overflowY: 'auto',
        scrollbarWidth: 'none',
        [breakpoint(sizes.mobile)]: {
            flexDirection: 'row',
            overflowX: 'auto',
            overflowY: 'hidden',
        },
    },
    group: {
        position: 'relative',
        display: 'flex',
    },
    button: {
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        width: rem(36),
        height: rem(36),
        flexShrink: 0,
        border: 'none',
        borderRadius: rem(9),
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        transition: transition('background, color', 0.15),
        '&:hover': {
            background: colors.surfaceHover,
            color: colors.text,
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.accent}`,
            outlineOffset: 1,
        },
    },
    active: {
        background: colors.accentSoft,
        color: colors.text,
        boxShadow: `inset 0 0 0 1px ${colors.accent}`,
        '&:hover': {
            background: colors.accentSoft,
        },
    },
    on: {
        color: colors.cyan,
    },
    caret: {
        position: 'absolute',
        right: 0,
        bottom: 0,
        width: rem(14),
        height: rem(14),
        padding: 0,
        border: 'none',
        background: 'none',
        cursor: 'pointer',
        '&::after': {
            content: '""',
            position: 'absolute',
            right: rem(3),
            bottom: rem(3),
            borderLeft: '5px solid transparent',
            borderBottom: `5px solid ${colors.textMuted}`,
        },
        '&:hover::after': {
            borderBottomColor: colors.text,
        },
    },
    divider: {
        width: rem(22),
        height: 1,
        margin: [rem(5), 0],
        background: colors.border,
        flexShrink: 0,
        [breakpoint(sizes.mobile)]: {
            width: 1,
            height: rem(22),
            margin: [0, rem(5)],
        },
    },
    spacer: {
        flex: 1,
    },
    menu: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(2),
        minWidth: rem(210),
    },
    menuItem: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        padding: [rem(7), rem(10)],
        border: 'none',
        borderRadius: rem(8),
        background: 'transparent',
        color: colors.text,
        fontSize: sizes.small + 1,
        textAlign: 'left',
        cursor: 'pointer',
        '&:hover': {
            background: colors.surfaceHover,
        },
        '& kbd': {
            marginLeft: 'auto',
            fontSize: sizes.tiny,
            color: colors.textDim,
            fontFamily: 'inherit',
        },
    },
    menuItemActive: {
        background: colors.accentSoft,
    },
}, {name: 'DrawingToolbar'});
