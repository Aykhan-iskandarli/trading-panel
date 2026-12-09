import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

// TradingView's "Change interval" box: a small card in the middle of the chart.
export const useIntervalDialogStyles = createUseStyles({
    box: {
        position: 'fixed',
        top: '40%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 1100,
        width: rem(260),
        padding: [rem(12), rem(16), rem(14)],
        borderRadius: rem(6),
        background: colors.surfaceRaised,
        border: `1px solid ${colors.border}`,
        boxShadow: `0 ${rem(4)} ${rem(24)} ${colors.shadow}`,
    },
    title: {
        display: 'block',
        marginBottom: rem(10),
        fontSize: rem(14),
        fontWeight: sizes.weight600,
        color: colors.text,
    },
    input: {
        width: '100%',
        height: rem(34),
        padding: [0, rem(10)],
        borderRadius: rem(6),
        border: `1px solid ${colors.accent}`,
        background: colors.surface,
        color: colors.text,
        fontSize: rem(16),
        outline: 'none',
        textTransform: 'uppercase',
    },
    hint: {
        display: 'block',
        marginTop: rem(8),
        fontSize: rem(13),
        color: colors.textMuted,
    },
    invalid: {
        color: colors.bear,
    },
});
