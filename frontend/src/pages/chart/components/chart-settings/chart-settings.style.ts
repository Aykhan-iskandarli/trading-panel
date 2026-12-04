import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useChartSettingsStyles = createUseStyles({
    section: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(8),
        padding: [rem(12), 0],
        borderBottom: `1px solid ${colors.border}`,
        '&:last-of-type': {
            borderBottom: 'none',
        },
    },
    heading: {
        fontSize: sizes.small,
        fontWeight: sizes.weight600,
        color: colors.textMuted,
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
    },
    row: {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: rem(8),
    },
    preset: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(8),
        padding: [rem(5), rem(10)],
        border: `1px solid ${colors.border}`,
        borderRadius: rem(8),
        background: colors.surface,
        color: colors.text,
        fontSize: sizes.small,
        cursor: 'pointer',
        '&:hover': {
            borderColor: colors.borderStrong,
        },
    },
    presetActive: {
        borderColor: colors.accent,
        background: colors.accentSoft,
    },
    chip: {
        display: 'inline-block',
        width: rem(14),
        height: rem(14),
        borderRadius: rem(4),
        border: `1px solid ${colors.borderStrong}`,
    },
    label: {
        minWidth: rem(90),
        fontSize: sizes.small + 1,
        color: colors.text,
    },
    hint: {
        fontSize: sizes.small,
        color: colors.textDim,
    },
}, {name: 'ChartSettings'});
