import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';
import {tvDialogHeading} from 'assets/styles/abstracts/dialog';

// TradingView's settings look: grey toggle pills (selected: lighter grey, white text), 11px section
// titles, the instrument groups on a slightly lighter tile, one light pill to start.
export const useSyncFormStyles = createUseStyles({
    form: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(24),
    },
    // Two presets as one segmented control.
    presets: {
        display: 'inline-flex',
        alignSelf: 'flex-start',
        gap: rem(2),
        padding: rem(3),
        borderRadius: rem(10),
        background: '#1E1E1E',
        maxWidth: '100%',
        [breakpoint(sizes.mobile)]: {
            alignSelf: 'stretch',
        },
    },
    preset: {
        height: rem(30),
        padding: [0, rem(14)],
        borderRadius: rem(8),
        border: 'none',
        background: 'transparent',
        color: colors.textMuted,
        fontSize: rem(13),
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        transition: transition('background, color', 0.15),
        [breakpoint(sizes.mobile)]: {
            flex: 1,
            padding: [0, rem(8)],
            fontSize: rem(12),
        },
        '&:hover': {
            color: colors.text,
        },
    },
    presetOn: {
        background: colors.paneActive,
        color: colors.white,
        fontWeight: sizes.weight500,
    },
    section: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(10),
    },
    label: {
        ...tvDialogHeading(),
    },
    groups: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
        gap: rem(8),
    },
    group: {
        padding: [rem(12), rem(14), rem(14)],
        borderRadius: rem(12),
        background: 'rgba(255, 255, 255, 0.03)',
        display: 'flex',
        flexDirection: 'column',
        gap: rem(10),
    },
    groupHead: {
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: rem(8),
        fontSize: rem(13),
        fontWeight: sizes.weight500,
        color: colors.text,
    },
    link: {
        flexShrink: 0,
        border: 0,
        background: 'transparent',
        color: colors.textMuted,
        fontSize: rem(12),
        cursor: 'pointer',
        padding: 0,
        '&:hover': {
            color: colors.white,
        },
    },
    chips: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: rem(6),
    },
    chip: {
        display: 'inline-flex',
        alignItems: 'center',
        height: rem(30),
        padding: [0, rem(12)],
        borderRadius: rem(8),
        border: `1px solid ${colors.border}`,
        background: 'transparent',
        color: colors.textMuted,
        fontSize: rem(13),
        cursor: 'pointer',
        transition: transition('background, color, border-color', 0.15),
        '&:hover': {
            color: colors.text,
            borderColor: '#4A4A4A',
        },
    },
    chipOn: {
        color: colors.white,
        background: colors.paneActive,
        borderColor: colors.paneActive,
        '&:hover': {
            color: colors.white,
            borderColor: '#4A4A4A',
        },
    },
    // Timeframe pills: a fixed width so the row reads as a scale.
    tfChip: {
        minWidth: rem(44),
        justifyContent: 'center',
    },
    footer: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        gap: rem(16),
        paddingTop: rem(20),
        borderTop: '1px solid #1F1F1F',
    },
    days: {
        width: rem(110),
    },
    estimate: {
        flex: 1,
        [breakpoint(sizes.mobile)]: {
            flexBasis: '100%',
            order: 3,
            paddingBottom: 0,
        },
        minWidth: rem(180),
        paddingBottom: rem(8),
        fontSize: rem(13),
        color: colors.textMuted,
    },
    hint: {
        marginTop: rem(-12),
        fontSize: rem(12),
        color: colors.textDim,
    },
}, {name: 'SyncForm'});
