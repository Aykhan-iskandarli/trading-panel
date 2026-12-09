import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, reducedMotion} from 'assets/styles/abstracts/mixins';

export const useChartPanelStyles = createUseStyles({
    '@keyframes panelPulse': {
        '0%, 100%': {opacity: 0.45},
        '50%': {opacity: 1},
    },
    panel: {
        position: 'relative',
        height: '100%',
        minHeight: rem(280),
        [breakpoint(sizes.mobile)]: {
            minHeight: 0,   // phone: two charts share the height
        },
        display: 'flex',
        flexDirection: 'column',
        background: colors.surface,
        borderRadius: rem(4),
        overflow: 'hidden',
    },
    '@keyframes livePulse': {
        '0%': {boxShadow: `0 0 0 0 ${colors.bull}`},
        '70%': {boxShadow: '0 0 0 5px transparent'},
        '100%': {boxShadow: '0 0 0 0 transparent'},
    },
    title: {
        fontWeight: 400,   // TradingView: the symbol title is not bold
    },
    // Logo + name: a click opens the symbol search for this chart (TradingView's legend does that).
    symbolButton: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 'inherit',
        margin: [-2, -4],
        padding: [2, 4],
        border: 'none',
        borderRadius: 4,
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        cursor: 'pointer',
        pointerEvents: 'auto',
        '&:hover:not(:disabled)': {
            background: 'rgba(255, 255, 255, 0.08)',
        },
        '&:disabled': {
            cursor: 'default',
        },
    },
    replay: {
        color: colors.cyan,
        fontWeight: sizes.weight600,
    },
    // Feed status as a small dot after the source (hover: what it means).
    dot: {
        width: rem(7),
        height: rem(7),
        marginLeft: rem(2),
        borderRadius: '50%',
        flexShrink: 0,
    },
    dot_live: {
        background: colors.bull,
        animation: '$livePulse 1.6s ease-out infinite',
        [reducedMotion]: {
            animation: 'none',
        },
    },
    dot_idle: {
        background: colors.textDim,
    },
    dot_connecting: {
        background: colors.warning,
    },
    dot_offline: {
        background: colors.bear,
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
    // The part that replay will hide: dimmed like TradingView (the price scale stays clear).
    pickDim: {
        position: 'absolute',
        zIndex: 2,
        background: 'rgba(10, 13, 22, 0.62)',
        pointerEvents: 'none',
    },
    pickDimLight: {
        background: 'rgba(255, 255, 255, 0.62)',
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
        '--lg-text': colors.text,
        '--lg-dim': colors.textDim,
        '--lg-hover': 'rgba(30, 30, 30, 0.85)',
        '--lg-line': colors.border,
        '--lg-button': colors.surfaceHover,
        '--lg-button-text': colors.white,
        '--lg-fold': 'rgba(15, 15, 15, 0.7)',
        '--lg-fold-line': colors.borderStrong,
    },
    // Light chart background: dark legend text, light hover boxes.
    bodyLight: {
        '--lg-text': '#131722',
        '--lg-dim': '#9598A1',
        '--lg-hover': 'rgba(255, 255, 255, 0.92)',
        '--lg-line': '#E0E3EB',
        '--lg-button': '#F0F3FA',
        '--lg-button-text': '#131722',
        '--lg-fold': 'rgba(255, 255, 255, 0.9)',
        '--lg-fold-line': '#D1D4DC',
    },
    canvas: {
        position: 'absolute',
        inset: 0,   // the legend floats over the chart
        zIndex: 0,  // own layer: the chart's canvases (z-index 2 inside) stay under the legend
        transition: 'opacity 0.18s ease',
    },
    // Switching symbol / interval: a still of the old chart lies over it and melts away when the new bars are in.
    ghost: {
        display: 'none',
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: 1,
        pointerEvents: 'none',
        transition: 'opacity 0.35s ease 0.15s, filter 0.35s ease 0.15s',   // a quick (cached) switch never dims
    },
    ghostWaiting: {
        opacity: 0.45,
        filter: 'blur(1.5px) saturate(0.8)',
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
        top: rem(30),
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
