import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';

export const useAccessSettingsStyles = createUseStyles({
    intro: {
        margin: [0, 0, rem(14)],
        color: colors.textMuted,
        fontSize: rem(13),
        lineHeight: 1.5,
    },
    row: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: rem(16),
        padding: [rem(12), 0],
        borderTop: `1px solid ${colors.border}`,
        cursor: 'pointer',
        '& div': {
            display: 'grid',
            gap: rem(2),
        },
        '& b': {
            fontSize: rem(14),
            color: colors.text,
        },
        '& span': {
            fontSize: rem(12),
            color: colors.textMuted,
        },
    },
    note: {
        margin: [rem(12), 0, 0],
        padding: rem(10),
        borderRadius: rem(4),
        background: colors.accentSoft,
        color: colors.textMuted,
        fontSize: rem(12),
        lineHeight: 1.5,
    },
});
