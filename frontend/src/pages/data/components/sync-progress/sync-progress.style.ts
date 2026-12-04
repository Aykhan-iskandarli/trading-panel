import {createUseStyles} from 'react-jss';
import colors, {gradients} from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {reducedMotion} from 'assets/styles/abstracts/mixins';

export const useSyncProgressStyles = createUseStyles({
    '@keyframes progressShine': {
        from: {backgroundPosition: '200% 0'},
        to: {backgroundPosition: '-200% 0'},
    },
    overall: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(12),
        marginBottom: rem(14),
    },
    track: {
        position: 'relative',
        flex: 1,
        height: rem(10),
        borderRadius: rem(10),
        background: colors.surface,
        border: `1px solid ${colors.border}`,
        overflow: 'hidden',
    },
    fill: {
        height: '100%',
        borderRadius: rem(10),
        background: gradients.accent,
    },
    shine: {
        position: 'absolute',
        inset: 0,
        background: `linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.18) 50%, transparent 100%)`,
        backgroundSize: '200% 100%',
        animation: '$progressShine 1.6s linear infinite',
        [reducedMotion]: {
            animation: 'none',
        },
    },
    percent: {
        minWidth: rem(48),
        textAlign: 'right',
        fontFamily: fonts.mono,
        fontSize: sizes.text,
        fontWeight: sizes.weight600,
    },
    list: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
        gap: rem(8),
        margin: 0,
        padding: 0,
        listStyle: 'none',
    },
    item: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(6),
        padding: [rem(9), rem(11)],
        borderRadius: rem(12),
        background: colors.surface,
        border: `1px solid ${colors.border}`,
    },
    itemHead: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        fontSize: sizes.small + 1,
    },
    tf: {
        fontFamily: fonts.mono,
        color: colors.textMuted,
    },
    badge: {
        marginLeft: 'auto',
        padding: [rem(1), rem(8)],
        borderRadius: rem(10),
        fontSize: sizes.tiny,
        fontWeight: sizes.weight600,
    },
    queued: {background: colors.surfaceHover, color: colors.textMuted},
    running: {background: colors.cyanSoft, color: colors.cyan},
    done: {background: colors.bullSoft, color: colors.bull},
    failed: {background: colors.bearSoft, color: colors.bear},
    cancelled: {background: colors.surfaceHover, color: colors.warning},
    miniTrack: {
        height: rem(4),
        borderRadius: rem(4),
        background: colors.surfaceHover,
        overflow: 'hidden',
    },
    miniFill: {
        height: '100%',
        background: colors.cyan,
    },
    meta: {
        display: 'flex',
        justifyContent: 'space-between',
        fontFamily: fonts.mono,
        fontSize: sizes.tiny,
        color: colors.textDim,
    },
    error: {
        fontSize: sizes.tiny,
        color: colors.bear,
        wordBreak: 'break-word',
    },
}, {name: 'SyncProgress'});
