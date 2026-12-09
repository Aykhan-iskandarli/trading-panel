import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

// TradingView's order labels: white, the line's colour for the border and the text.
export const LABEL_BG = '#FFFFFF';

export const usePaperOverlayStyles = createUseStyles({
    root: {
        position: 'absolute',
        inset: `${rem(30)} 0 0 0`,
        zIndex: 3,
        pointerEvents: 'none',
        overflow: 'hidden',
    },
    zone: {
        position: 'absolute',
        pointerEvents: 'none',
    },
    line: {
        position: 'absolute',
        left: 0,
        height: 0,
        borderTop: '1px solid',
    },
    dashed: {
        borderTopStyle: 'dashed',
    },
    // Invisible strip over a draggable line.
    grip: {
        position: 'absolute',
        left: 0,
        height: rem(9),
        transform: 'translateY(-50%)',
        pointerEvents: 'auto',
        cursor: 'ns-resize',
    },
    '@keyframes glow': {
        '0%': {boxShadow: '0 0 0 3px var(--halo), 0 0 0 3px var(--glow)'},
        '70%': {boxShadow: `0 0 0 3px var(--halo), 0 0 0 ${rem(10)} transparent`},
        '100%': {boxShadow: '0 0 0 3px var(--halo), 0 0 0 3px transparent'},
    },
    // TradingView's order / position / TP / SL label: [⊖] [Side] [⋮⋮ qty | value >], in the line's colour.
    label: {
        position: 'absolute',
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        height: rem(20),
        transform: 'translate(-100%, -50%)',
        fontSize: rem(12),
        fontWeight: 400,
        pointerEvents: 'none',
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums',
        userSelect: 'none',
        '& > *': {
            pointerEvents: 'auto',
        },
    },
    // Close / cancel: a round button with a minus, left of the label.
    circle: {
        display: 'grid',
        placeItems: 'center',
        width: rem(18),
        height: rem(18),
        padding: 0,
        border: '1px solid currentColor',
        borderRadius: '50%',
        background: LABEL_BG,
        color: 'inherit',
        cursor: 'pointer',
        '& span': {
            width: rem(8),
            height: 0,
            borderTop: '1.5px solid currentColor',
        },
        '&:hover:not(:disabled)': {
            background: 'currentColor',
            '& span': {
                borderTopColor: colors.white,
            },
        },
        '&:disabled': {
            cursor: 'not-allowed',
            opacity: 0.5,
        },
    },
    // The order's side: a filled pill that glows without stop, as on TradingView.
    side: {
        display: 'flex',
        alignItems: 'center',
        height: rem(20),
        padding: [0, rem(10)],
        borderRadius: rem(10),
        color: colors.white,
        fontWeight: sizes.weight600,
        animation: '$glow 1.6s ease-out infinite',
    },
    box: {
        position: 'relative',
        display: 'flex',
        alignItems: 'stretch',
        height: rem(20),
        marginRight: rem(7),
        border: '1px solid currentColor',
        borderRightWidth: 0,
        borderRadius: [rem(4), 0, 0, rem(4)],
        background: LABEL_BG,
    },
    tip: {
        position: 'absolute',
        top: rem(-1),
        right: rem(-8),
        overflow: 'visible',
        pointerEvents: 'none',
    },
    // TradingView's bracket handle on the right: one vertical line from SL to TP with a ring on each level.
    bracket: {
        position: 'absolute',
        width: 0,
        borderLeft: '1px solid',
        transform: 'translateX(-50%)',
        pointerEvents: 'none',
    },
    knob: {
        position: 'absolute',
        width: rem(9),
        height: rem(9),
        border: '1px solid',
        borderRadius: '50%',
        background: LABEL_BG,
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
    },
    partOn: {
        background: 'rgba(0, 0, 0, 0.08)',
    },
    // TradingView's "Order size" window: frosted dark card under the order's label, right edges aligned.
    sizePop: {
        position: 'absolute',
        transform: 'translateX(-100%)',
        width: rem(300),
        padding: [rem(14), rem(16), rem(16)],
        borderRadius: rem(10),
        background: 'rgba(30, 30, 30, 0.92)',
        backdropFilter: 'blur(15px) saturate(0.75)',
        boxShadow: `inset 0 0 0 1px rgba(140, 140, 140, 0.15), 0 ${rem(6)} ${rem(24)} ${colors.shadow}`,
        color: colors.text,
        fontSize: rem(14),
        fontWeight: 400,
        pointerEvents: 'auto',
        zIndex: 5,
        whiteSpace: 'normal',
    },
    sizeHead: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: rem(14),
        fontSize: rem(16),
        fontWeight: sizes.weight600,
        color: colors.white,
    },
    sizeClose: {
        display: 'grid',
        placeItems: 'center',
        width: rem(26),
        height: rem(26),
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        color: colors.paneIcon,
        cursor: 'pointer',
        '&:hover': {
            background: colors.paneHover,
            color: colors.white,
        },
    },
    sizeLabel: {
        display: 'block',
        marginBottom: rem(6),
        color: colors.textMuted,
    },
    sizeField: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        marginBottom: rem(12),
    },
    sizeInput: {
        flex: 1,
        minWidth: 0,
    },
    sizeValue: {
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums',
        '& small': {
            marginLeft: rem(4),
            fontSize: rem(11),
            color: colors.textMuted,
        },
    },
    sizeInfo: {
        display: 'flex',
        flexDirection: 'column',
        gap: rem(6),
        padding: [rem(10), rem(12)],
        borderRadius: rem(8),
        background: 'rgba(0, 0, 0, 0.35)',
        fontSize: rem(13),
        color: colors.textMuted,
        '& span': {
            display: 'flex',
            justifyContent: 'space-between',
        },
        '& b': {
            fontWeight: 400,
            color: colors.text,
            fontVariantNumeric: 'tabular-nums',
        },
        '& small': {
            marginLeft: rem(4),
            fontSize: rem(10),
            color: colors.textMuted,
        },
    },
    sizeOk: {
        width: '100%',
        height: rem(36),
        marginTop: rem(12),
        border: 'none',
        borderRadius: rem(8),
        background: '#F2F2F2',
        color: colors.ink,
        fontSize: rem(14),
        fontWeight: sizes.weight600,
        cursor: 'pointer',
        '&:hover': {
            background: colors.white,
        },
    },
    unit: {
        marginLeft: rem(4),
        fontSize: rem(10),
    },
    part: {
        position: 'relative',
        zIndex: 1,
        display: 'flex',
        alignItems: 'center',
        padding: [0, rem(6)],
        border: 'none',
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
    },
    divided: {
        borderLeft: '1px solid currentColor',
    },
    // Six dots to drag by.
    grip2: {
        width: rem(8),
        padding: 0,
        marginLeft: rem(6),
        marginRight: rem(2),
        backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1.3px)',
        backgroundSize: `${rem(4)} ${rem(4)}`,
        backgroundPosition: 'center',
        backgroundRepeat: 'repeat',
        backgroundClip: 'content-box',
        opacity: 0.8,
        boxSizing: 'border-box',
        paddingTop: rem(5),
        paddingBottom: rem(5),
    },
    drag: {
        cursor: 'ns-resize',
    },
    button: {
        cursor: 'pointer',
        borderRadius: rem(3),
        '&:hover': {
            background: colors.surfaceHover,
        },
        '&:disabled': {
            cursor: 'not-allowed',
            opacity: 0.5,
        },
    },
    title: {
        color: colors.white,
    },
    qtyInput: {
        width: `${rem(64)} !important`,
        '& .ant-input': {
            height: rem(18),
            padding: [0, rem(4)],
            fontSize: sizes.tiny,
            fontWeight: sizes.weight600,
            textAlign: 'center',
        },
    },
    // Not sent yet: dashed border, the ✓ stands out.
    draft: {
        borderStyle: 'dashed',
    },
    send: {
        color: `${colors.bull} !important`,
        fontWeight: sizes.weight700,
    },
    ok: {
        color: colors.bull,
    },
    axis: {
        position: 'absolute',
        transform: 'translateY(-50%)',
        padding: [rem(1), rem(4)],
        borderRadius: rem(2),
        fontSize: sizes.tiny,
        fontWeight: sizes.weight600,
        color: colors.white,
        fontVariantNumeric: 'tabular-nums',
        pointerEvents: 'none',
    },
    up: {
        color: colors.bull,
    },
    down: {
        color: colors.bear,
    },
}, {name: 'PaperOverlay'});
