import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const usePaperPanelStyles = createUseStyles({
    panel: {
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: rem(4),
        background: colors.surface,
        overflow: 'hidden',
        position: 'relative',
    },
    // While dragging, the chart iframes / canvases must not steal the pointer or select text.
    panelDragging: {
        userSelect: 'none',
    },
    // The top edge: a thin invisible strip with the row-resize cursor, lit while hovered or dragged.
    resizer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: rem(6),
        zIndex: 3,
        cursor: 'row-resize',
        touchAction: 'none',
        '&::after': {
            content: '""',
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: 2,
            background: 'transparent',
            transition: 'background .12s',
        },
        '&:hover::after': {
            background: colors.borderStrong,
        },
    },
    resizerOn: {
        '&::after': {
            background: colors.borderStrong,
        },
    },
    // TradingView's panel bar: "Paper Trading ▾" on the left, minimise on the right.
    header: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(16),
        padding: [0, rem(8), 0, rem(6)],
        minHeight: rem(40),
        fontSize: rem(13),
        color: colors.textMuted,
        overflowX: 'auto',
        scrollbarWidth: 'none',
    },
    title: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(6),
        height: rem(30),
        padding: [0, rem(10)],
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        whiteSpace: 'nowrap',
        fontSize: rem(14),
        color: colors.text,
        cursor: 'pointer',
        '&:hover': {
            background: colors.paneHover,
            color: colors.white,
        },
    },
    // The account strip: the account in its own darker pill, then "title value" pairs.
    summary: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(18),
        whiteSpace: 'nowrap',
    },
    summaryBar: {
        display: 'flex',
        alignItems: 'center',
        minHeight: rem(44),
        padding: [rem(4), rem(16), rem(4), rem(4)],
        borderRadius: rem(22),
        background: '#1E1E1E',
        overflowX: 'auto',
        scrollbarWidth: 'none',
    },
    account: {
        display: 'flex',
        alignItems: 'baseline',
        gap: rem(6),
        height: rem(36),
        lineHeight: rem(36),
        padding: [0, rem(16)],
        borderRadius: rem(18),
        background: colors.ink,
        fontSize: rem(14),
        color: colors.text,
        '& b': {
            fontWeight: 400,
            color: colors.white,
            fontVariantNumeric: 'tabular-nums',
        },
        '& small': {
            fontSize: rem(11),
            color: colors.textMuted,
        },
    },
    badgeReplay: {
        boxShadow: `inset 0 0 0 1px ${colors.cyan}`,
    },
    metric: {
        display: 'flex',
        alignItems: 'baseline',
        gap: rem(8),
        whiteSpace: 'nowrap',
        fontSize: rem(14),
        color: colors.textMuted,
        '& b': {
            color: colors.text,
            fontWeight: 400,
            fontVariantNumeric: 'tabular-nums',
        },
    },
    pills: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: rem(6),
        margin: [rem(12), 0, rem(4)],
    },
    pill: {
        height: rem(30),
        padding: [0, rem(12)],
        border: 'none',
        borderRadius: rem(15),
        background: '#2A2A2A',
        color: colors.text,
        fontSize: rem(14),
        cursor: 'pointer',
        '&:hover': {
            background: '#363636',
        },
    },
    pillOn: {
        background: `${colors.white} !important`,
        color: colors.ink,
    },
    content: {
        flex: 1,
        minHeight: 0,
        overflow: 'auto',
    },
    up: {
        color: `${colors.bull} !important`,
    },
    down: {
        color: `${colors.bear} !important`,
    },
    spacer: {
        flex: 1,
    },
    trade: {
        height: rem(24),
        padding: [0, rem(14)],
        borderRadius: rem(6),
        border: 'none',
        fontWeight: sizes.weight600,
        fontSize: sizes.small,
        cursor: 'pointer',
        '&:disabled': {
            opacity: 0.4,
            cursor: 'not-allowed',
        },
    },
    sell: {
        background: colors.bear,
        color: colors.white,
    },
    buy: {
        background: colors.bull,
        color: colors.ink,
    },
    iconButton: {
        width: rem(24),
        height: rem(24),
        borderRadius: rem(4),
        border: 'none',
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        '&:hover': {
            color: colors.text,
            background: colors.surfaceHover,
        },
    },
    body: {
        display: 'flex',
        flexDirection: 'column',
        padding: [rem(4), rem(16), rem(8)],
        overflow: 'hidden',
        '& .ant-tabs': {
            height: '100%',
        },
        '& .ant-tabs-nav': {
            marginBottom: rem(4),
        },
        '& .ant-tabs-content, & .ant-tabs-tabpane': {
            height: '100%',
        },
        '& .ant-table': {
            background: 'transparent',
            fontSize: sizes.small,
        },
        '& .ant-table-cell': {
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'nowrap',
        },
    },
    empty: {
        display: 'grid',
        placeItems: 'center',
        height: '100%',
        minHeight: rem(120),
        textAlign: 'center',
        color: colors.text,
        fontSize: rem(14),
    },
    side: {
        fontWeight: sizes.weight600,
        textTransform: 'uppercase',
        fontSize: sizes.tiny,
    },
    cell: {
        width: rem(110),
    },
    link: {
        border: 'none',
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        padding: [0, rem(4)],
        fontSize: sizes.small,
        '&:hover': {
            color: colors.bear,
        },
    },
    stats: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
        gap: rem(8),
        alignContent: 'start',
        height: '100%',
        overflowY: 'auto',
    },
    tile: {
        padding: [rem(8), rem(10)],
        borderRadius: rem(4),
        background: colors.surfaceRaised,
        fontSize: sizes.tiny,
        color: colors.textMuted,
        '& b': {
            display: 'block',
            marginTop: rem(2),
            fontSize: sizes.text,
            color: colors.text,
            fontVariantNumeric: 'tabular-nums',
        },
    },
    curve: {
        gridColumn: '1 / -1',
        height: rem(70),
        borderRadius: rem(4),
        background: colors.surfaceRaised,
        padding: rem(6),
        '& svg': {
            width: '100%',
            height: '100%',
            display: 'block',
        },
    },
    field: {
        display: 'grid',
        gridTemplateColumns: `${rem(130)} 1fr`,
        alignItems: 'center',
        gap: rem(10),
        marginBottom: rem(10),
        fontSize: sizes.small,
        color: colors.textMuted,
    },
    note: {
        fontSize: sizes.tiny,
        color: colors.textDim,
    },
}, {name: 'PaperPanel'});
