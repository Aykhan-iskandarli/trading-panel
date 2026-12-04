import {createUseStyles} from 'react-jss';
import colors, {gradients} from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {reducedMotion} from 'assets/styles/abstracts/mixins';

export const useChartPanelStyles = createUseStyles({
    '@keyframes panelPulse': {
        '0%, 100%': {opacity: 0.45},
        '50%': {opacity: 1},
    },
    panel: {
        position: 'relative',
        height: '100%',
        minHeight: rem(280),
        display: 'flex',
        flexDirection: 'column',
        background: colors.glass,
        backdropFilter: 'blur(18px)',
        border: `1px solid ${colors.border}`,
        borderRadius: rem(sizes.radius + 2),
        boxShadow: `0 10px 40px ${colors.shadow}`,
        overflow: 'hidden',
        // Thin gradient line on top: tells the two panels apart at a glance.
        '&::before': {
            content: '""',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: gradients.accent,
            opacity: 0.85,
        },
    },
    partner: {
        '&::before': {
            background: `linear-gradient(90deg, ${colors.cyan}, transparent)`,
        },
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        padding: [rem(12), rem(14), rem(6)],
        minHeight: rem(54),
    },
    titleBlock: {
        display: 'flex',
        flexDirection: 'column',
        minWidth: 0,
        lineHeight: 1.2,
        '& h2': {
            fontSize: sizes.base,
            whiteSpace: 'nowrap',
        },
    },
    meta: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(6),
        fontFamily: fonts.mono,
        fontSize: sizes.tiny,
        color: colors.textDim,
    },
    badge: {
        padding: [rem(1), rem(7)],
        borderRadius: rem(6),
        border: `1px solid ${colors.border}`,
        color: colors.textMuted,
        whiteSpace: 'nowrap',
    },
    roleBadge: {
        padding: [rem(1), rem(7)],
        borderRadius: rem(6),
        background: colors.accentSoft,
        color: colors.text,
        fontFamily: fonts.font,
        fontWeight: sizes.weight600,
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        fontSize: sizes.tiny - 1,
    },
    '@keyframes livePulse': {
        '0%': {boxShadow: `0 0 0 0 ${colors.bull}`},
        '70%': {boxShadow: '0 0 0 5px transparent'},
        '100%': {boxShadow: '0 0 0 0 transparent'},
    },
    live: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: rem(5),
        padding: [rem(1), rem(7)],
        borderRadius: rem(6),
        fontFamily: fonts.font,
        fontWeight: sizes.weight600,
        fontSize: sizes.tiny - 1,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
    },
    liveDot: {
        width: rem(6),
        height: rem(6),
        borderRadius: '50%',
        background: 'currentColor',
    },
    live_live: {
        background: colors.bullSoft,
        color: colors.bull,
        '& $liveDot': {
            animation: '$livePulse 1.6s ease-out infinite',
            [reducedMotion]: {
                animation: 'none',
            },
        },
    },
    live_idle: {
        background: colors.surfaceHover,
        color: colors.textMuted,
    },
    live_connecting: {
        background: colors.surfaceHover,
        color: colors.warning,
    },
    live_offline: {
        background: colors.bearSoft,
        color: colors.bear,
    },
    replay: {
        background: colors.cyanSoft,
        color: colors.cyan,
    },
    picking: {
        cursor: 'crosshair',
    },
    // Replay start chooser: everything right of this line is hidden once clicked.
    pickLine: {
        position: 'absolute',
        zIndex: 3,
        width: 0,
        borderLeft: `2px dashed ${colors.cyan}`,
        pointerEvents: 'none',
    },
    roleBadgePartner: {
        background: colors.cyanSoft,
    },
    price: {
        marginLeft: 'auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        fontFamily: fonts.mono,
        fontVariantNumeric: 'tabular-nums',
        lineHeight: 1.2,
    },
    last: {
        fontSize: sizes.large,
        fontWeight: sizes.weight600,
    },
    change: {
        fontSize: sizes.small,
        whiteSpace: 'nowrap',
    },
    up: {
        color: colors.bull,
    },
    down: {
        color: colors.bear,
    },
    body: {
        position: 'relative',
        flex: 1,
        minHeight: 0,
    },
    canvas: {
        position: 'absolute',
        inset: `${rem(30)} 0 0 0`,
    },
    tip: {
        position: 'absolute',
        zIndex: 4,
        pointerEvents: 'none',
        padding: [rem(5), rem(9)],
        borderRadius: rem(6),
        background: 'rgba(42, 46, 57, 0.95)',
        color: '#ffffff',
        fontSize: sizes.small,
        lineHeight: 1.45,
        whiteSpace: 'nowrap',
        boxShadow: `0 4px 14px ${colors.shadow}`,
    },
    history: {
        position: 'absolute',
        top: rem(36),
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 3,
        padding: [rem(3), rem(10)],
        borderRadius: rem(20),
        background: colors.surfaceRaised,
        border: `1px solid ${colors.borderStrong}`,
        color: colors.textMuted,
        fontSize: sizes.tiny,
        animation: '$panelPulse 1.4s ease-in-out infinite',
        [reducedMotion]: {
            animation: 'none',
        },
    },
}, {name: 'ChartPanel'});
