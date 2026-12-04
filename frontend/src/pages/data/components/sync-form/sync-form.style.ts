import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {transition} from 'assets/styles/abstracts/mixins';

export const useSyncFormStyles = createUseStyles({
    form: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(16),
    },
    presets: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: rem(8),
    },
    preset: {
        padding: [rem(8), rem(14)],
        borderRadius: rem(12),
        border: `1px dashed ${colors.borderStrong}`,
        background: 'transparent',
        color: colors.textMuted,
        fontSize: sizes.small + 1,
        cursor: 'pointer',
        transition: transition('all', 0.18),
        '&:hover': {
            color: colors.text,
            borderColor: colors.accent,
            background: colors.accentSoft,
        },
    },
    section: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(8),
    },
    label: {
        fontSize: sizes.tiny - 1,
        fontWeight: sizes.weight600,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: colors.textDim,
    },
    groups: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: rem(10),
    },
    group: {
        padding: rem(10),
        borderRadius: rem(12),
        border: `1px solid ${colors.border}`,
        background: colors.surface,
        display: 'flex',
        flexDirection: 'column',
        gap: rem(8),
    },
    groupHead: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: sizes.small + 1,
        fontWeight: sizes.weight600,
    },
    link: {
        border: 0,
        background: 'transparent',
        color: colors.cyan,
        fontSize: sizes.small,
        cursor: 'pointer',
        padding: 0,
    },
    chips: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: rem(6),
    },
    chip: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(6),
        minHeight: rem(30),
        padding: [0, rem(11)],
        borderRadius: rem(20),
        border: `1px solid ${colors.border}`,
        background: 'transparent',
        color: colors.textMuted,
        fontSize: sizes.small + 1,
        cursor: 'pointer',
        transition: transition('all', 0.16),
        '&:hover': {
            color: colors.text,
            borderColor: colors.borderStrong,
        },
    },
    chipOn: {
        color: colors.text,
        background: colors.accentSoft,
        borderColor: colors.accent,
    },
    mono: {
        fontFamily: fonts.mono,
        fontSize: sizes.small,
    },
    footer: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: rem(12),
    },
    estimate: {
        fontFamily: fonts.mono,
        fontSize: sizes.small,
        color: colors.textMuted,
    },
    hint: {
        fontSize: sizes.small,
        color: colors.textDim,
    },
}, {name: 'SyncForm'});
