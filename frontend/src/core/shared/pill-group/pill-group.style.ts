import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {transition} from 'assets/styles/abstracts/mixins';

export const usePillGroupStyles = createUseStyles({
    group: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(2),
        padding: rem(3),
        borderRadius: rem(12),
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        flexShrink: 0,
    },
    pill: {
        position: 'relative',
        minHeight: rem(32),
        padding: [0, rem(11)],
        border: 0,
        borderRadius: rem(9),
        background: 'transparent',
        color: colors.textMuted,
        fontFamily: fonts.font,
        fontSize: sizes.small + 1,
        fontWeight: sizes.weight500,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        transition: transition('color', 0.15),
        '&:hover': {
            color: colors.text,
        },
    },
    mono: {
        fontFamily: fonts.mono,
        fontSize: sizes.small,
        padding: [0, rem(9)],
    },
    selected: {
        color: colors.text,
    },
    disabled: {
        color: colors.textDim,
        cursor: 'not-allowed',
        '&:hover': {
            color: colors.textDim,
        },
    },
    highlight: {
        position: 'absolute',
        inset: 0,
        borderRadius: rem(9),
        background: colors.surfaceHover,
        border: `1px solid ${colors.borderStrong}`,
        boxShadow: `0 0 0 1px ${colors.accentSoft}, 0 4px 14px ${colors.shadow}`,
    },
    label: {
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(6),
    },
}, {name: 'PillGroup'});
