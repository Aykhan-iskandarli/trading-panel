import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const usePositionSettingsStyles = createUseStyles({
    field: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(4),
        fontSize: sizes.tiny,
        color: colors.textMuted,
        whiteSpace: 'nowrap',
    },
    number: {
        width: rem(92),
    },
    small: {
        width: rem(70),
    },
    unit: {
        display: 'flex',
        borderRadius: rem(6),
        overflow: 'hidden',
        border: `1px solid ${colors.borderStrong}`,
    },
    unitButton: {
        minWidth: rem(24),
        height: rem(24),
        padding: [0, rem(5)],
        border: 'none',
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        fontSize: sizes.tiny,
        '&:hover': {
            color: colors.text,
        },
    },
    unitActive: {
        background: colors.accentSoft,
        color: colors.text,
    },
    qty: {
        fontSize: sizes.tiny,
        fontWeight: sizes.weight600,
        color: colors.text,
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums',
    },
}, {name: 'PositionSettings'});
