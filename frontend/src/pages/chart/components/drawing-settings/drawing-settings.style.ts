import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {tvDialog} from 'assets/styles/abstracts/dialog';

export const useDrawingSettingsStyles = createUseStyles({
    root: {
        ...tvDialog(),
        '& .ant-modal-body': {
            padding: [0, rem(20)],
        },
    },
    actions: {
        display: 'flex',
        gap: rem(12),
    },
    body: {
        minHeight: rem(300),
        maxHeight: '62vh',
        overflowY: 'auto',
        paddingRight: rem(4),
    },
    row: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        minHeight: rem(38),
        fontSize: sizes.small,
        color: colors.text,
    },
    label: {
        width: rem(130),
        flexShrink: 0,
        color: colors.textMuted,
    },
    controls: {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: rem(8),
    },
    section: {
        margin: [rem(14), 0, rem(6)],
        fontSize: sizes.tiny,
        fontWeight: sizes.weight600,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        color: colors.textMuted,
    },
    levels: {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap: [rem(6), rem(18)],
    },
    level: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(6),
    },
    levelValue: {
        width: rem(86),
    },
    remove: {
        border: 'none',
        background: 'transparent',
        color: colors.textDim,
        cursor: 'pointer',
        fontSize: rem(16),
        lineHeight: 1,
        '&:hover': {
            color: colors.bear,
        },
    },
    segment: {
        display: 'inline-flex',
        borderRadius: rem(6),
        overflow: 'hidden',
        border: `1px solid ${colors.borderStrong}`,
    },
    segmentButton: {
        minWidth: rem(34),
        height: rem(28),
        padding: [0, rem(8)],
        border: 'none',
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        fontSize: sizes.tiny,
        '&:hover': {
            color: colors.text,
        },
    },
    segmentActive: {
        background: colors.accentSoft,
        color: colors.text,
    },
    lineSample: {
        display: 'block',
        width: rem(20),
        borderTop: '2px solid currentColor',
    },
    number: {
        width: rem(130),
    },
    small: {
        width: rem(80),
    },
    dateInput: {
        height: rem(30),
        padding: [0, rem(8)],
        borderRadius: rem(6),
        border: `1px solid ${colors.borderStrong}`,
        background: colors.surface,
        color: colors.text,
        colorScheme: 'dark',
        fontFamily: 'inherit',
    },
    textarea: {
        width: '100%',
    },
    footer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: rem(8),
    },
    hint: {
        fontSize: sizes.tiny,
        color: colors.textDim,
    },
}, {name: 'DrawingSettings'});
