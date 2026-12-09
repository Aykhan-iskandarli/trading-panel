import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

// A panel in the manner of TradingView's settings window: #131313 with a faint inner edge,
// soft 16px corners, a quiet 16px title and roomy padding.
export const useGlassCardStyles = createUseStyles({
    card: {
        position: 'relative',
        background: '#131313',
        borderRadius: rem(16),
        boxShadow: 'inset 0 0 0 1px rgba(140, 140, 140, 0.1)',
        overflow: 'hidden',
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        minHeight: rem(34),
        padding: [rem(18), rem(24), rem(6)],
        '@media (max-width: 640px)': {
            padding: [rem(14), rem(16), rem(4)],
        },
        '& h2': {
            fontSize: rem(16),
            lineHeight: rem(24),
            fontWeight: sizes.weight600,
            color: colors.paneIcon,
        },
    },
    icon: {
        display: 'grid',
        placeItems: 'center',
        color: colors.textMuted,
        flexShrink: 0,
    },
    extra: {
        marginLeft: 'auto',
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
    },
    body: {
        padding: [rem(12), rem(24), rem(24)],
        '@media (max-width: 640px)': {
            padding: [rem(10), rem(16), rem(16)],
        },
    },
}, {name: 'GlassCard'});
