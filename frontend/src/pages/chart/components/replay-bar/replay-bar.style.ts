import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

export const useReplayBarStyles = createUseStyles({
    bar: {
        position: 'absolute',
        left: '50%',
        bottom: rem(44),
        zIndex: 20,
        display: 'flex',
        alignItems: 'center',
        gap: rem(2),
        padding: rem(3),
        background: colors.surfaceRaised,
        borderRadius: rem(6),
        boxShadow: `0 2px 12px ${colors.shadow}, 0 0 0 1px ${colors.border}`,
        whiteSpace: 'nowrap',
        [breakpoint(sizes.mobile)]: {
            flexWrap: 'wrap',
            justifyContent: 'center',
            maxWidth: '94vw',
            whiteSpace: 'normal',
        },
    },
    hint: {
        padding: [0, rem(6)],
        fontSize: sizes.small,
        color: colors.text,
    },
    button: {
        display: 'grid',
        placeItems: 'center',
        minWidth: rem(32),
        height: rem(32),
        padding: [0, rem(8)],
        border: 'none',
        borderRadius: rem(4),
        background: 'transparent',
        color: colors.text,
        fontSize: rem(13),
        cursor: 'pointer',
        transition: transition('all', 0.15),
        '&:hover:not(:disabled)': {
            color: colors.white,
            background: colors.surfaceHover,
        },
        '&:disabled': {
            opacity: 0.4,
            cursor: 'default',
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.accent}`,
            outlineOffset: -2,
        },
    },
    // Dropdown buttons: value + small chevron.
    select: {
        gridAutoFlow: 'column',
        gap: rem(4),
    },
    primary: {
        color: colors.ink,
        background: colors.cyan,
        '&:hover:not(:disabled)': {
            color: colors.ink,
            background: colors.cyan,
            filter: 'brightness(1.1)',
        },
    },
    divider: {
        width: 1,
        alignSelf: 'stretch',
        margin: [rem(4), rem(2)],
        background: colors.border,
    },
    group: {
        display: 'flex',
        gap: rem(2),
        padding: rem(2),
        borderRadius: rem(9),
        background: colors.surface,
    },
    chip: {
        minWidth: rem(30),
        height: rem(26),
        padding: [0, rem(7)],
        border: 'none',
        borderRadius: rem(7),
        background: 'transparent',
        color: colors.textMuted,
        fontFamily: fonts.mono,
        fontSize: sizes.tiny,
        cursor: 'pointer',
        '&:hover': {
            color: colors.text,
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.cyan}`,
        },
    },
    chipOn: {
        color: colors.cyan,
        background: colors.cyanSoft,
    },
    label: {
        fontSize: sizes.tiny - 1,
        fontWeight: sizes.weight600,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        color: colors.textDim,
        paddingLeft: rem(2),
    },
    clock: {
        minWidth: rem(132),
        padding: [0, rem(6)],
        fontSize: rem(13),
        fontVariantNumeric: 'tabular-nums',
        color: colors.text,
        textAlign: 'center',
    },
    state: {
        display: 'block',
        fontFamily: fonts.font,
        fontSize: sizes.tiny - 1,
        color: colors.warning,
    },
    picker: {
        width: rem(190),
    },
}, {name: 'ReplayBar'});
