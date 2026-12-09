import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';

export const useIndicatorLegendStyles = createUseStyles({
    list: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: rem(1),
        marginTop: rem(2),
        pointerEvents: 'auto',
    },
    row: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        height: rem(28),
        padding: [0, rem(2), 0, rem(8)],
        marginLeft: rem(-8),
        borderRadius: rem(6),
        fontSize: rem(14),
        // TradingView: the hovered line becomes a small box with its name and the action icons.
        '&:hover, &:focus-within': {
            background: `var(--lg-hover, rgba(19, 19, 19, 0.95))`,
            boxShadow: `0 0 0 1px var(--lg-line, ${colors.borderStrong})`,
        },
        '&:hover $actions, &:focus-within $actions': {
            visibility: 'visible',
        },
    },
    name: {
        whiteSpace: 'nowrap',
    },
    // Hidden indicator: dimmed name, the crossed eye always shown.
    off: {
        '& $name': {
            color: `var(--lg-dim, ${colors.textDim})`,
        },
        '& $actions': {
            visibility: 'visible',
        },
    },
    actions: {
        display: 'inline-flex',
        gap: rem(2),
        visibility: 'hidden',
    },
    button: {
        display: 'inline-grid',
        gridAutoFlow: 'column',
        alignItems: 'center',
        gap: rem(3),
        minWidth: rem(24),
        height: rem(24),
        padding: [0, rem(3)],
        border: 'none',
        borderRadius: rem(4),
        background: 'transparent',
        color: `var(--lg-text, ${colors.text})`,
        fontSize: rem(12),
        cursor: 'pointer',
        '&:hover': {
            background: `var(--lg-button, ${colors.surfaceHover})`,
            color: `var(--lg-button-text, ${colors.white})`,
        },
        '&:focus-visible': {
            outline: `2px solid ${colors.accent}`,
            outlineOffset: -2,
        },
    },
    fold: {
        'body[data-tool-menu] &': {
            visibility: 'hidden',
        },
        padding: [0, rem(5)],
        border: `1px solid var(--lg-fold-line, ${colors.borderStrong})`,
        background: `var(--lg-fold, rgba(15, 15, 15, 0.7))`,
    },
    up: {
        transform: 'rotate(180deg)',
    },
    // Values at the hovered bar, one colour per plot (as TradingView's legend).
    values: {
        display: 'inline-flex',
        gap: rem(6),
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums',
    },
    // A pane's own legend, at the top left of that pane.
    pane: {
        position: 'absolute',
        zIndex: 2,
        left: rem(8),
        fontSize: rem(13),
        color: `var(--lg-text, ${colors.text})`,
        pointerEvents: 'none',
        '& > *': {
            pointerEvents: 'auto',
        },
    },
    alert: {
        color: colors.warning,
    },
    tip: {
        display: 'grid',
        gap: rem(4),
        fontSize: rem(12),
    },
    warn: {
        color: colors.warning,
    },
    spin: {
        animation: '$spin 0.8s linear infinite',
    },
    '@keyframes spin': {
        from: {transform: 'rotate(0deg)'},
        to: {transform: 'rotate(360deg)'},
    },
}, {name: 'IndicatorLegend'});
