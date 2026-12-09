import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {POPUP_HOVER, POPUP_LINE, tvPopup} from 'assets/styles/abstracts/popup';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {breakpoint, transition} from 'assets/styles/abstracts/mixins';

const FAVORITE = '#FFCA3B';   // TradingView's favourite star

// Flat tool column: solid panel, square buttons, grey hover / active, full-width dividers.
export const useDrawingToolbarStyles = createUseStyles({
    bar: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: rem(4),
        width: rem(52),
        flexShrink: 0,
        padding: [rem(6), 0],
        background: colors.pane,
        borderRight: `1px solid ${colors.paneLine}`,
        borderRadius: rem(4),
        overflowY: 'auto',
        scrollbarWidth: 'none',
        [breakpoint(sizes.mobile)]: {
            flexDirection: 'row',
            width: 'auto',
            padding: [0, rem(6)],
            borderRight: 'none',
            borderBottom: `1px solid ${colors.paneLine}`,
            overflowX: 'auto',
            overflowY: 'hidden',
        },
    },
    group: {
        position: 'relative',
        display: 'flex',
        '&:hover $caret': {
            opacity: 1,
        },
    },
    button: {
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        width: rem(34),
        height: rem(34),
        flexShrink: 0,
        padding: 0,          // the browser's default button padding pushed the 28px icon off centre
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        color: colors.paneIcon,
        cursor: 'pointer',
        outline: 'none',
        transition: transition('background, color', 0.1),
        // TradingView draws no focus ring here; keyboard focus shows as the hover fill.
        '&:hover, &:focus-visible': {
            background: colors.paneHover,
            color: colors.paneIcon,
        },
    },
    active: {
        background: colors.paneActive,
        color: colors.paneIcon,
        '&:hover': {
            background: colors.paneActive,
        },
    },
    on: {
        color: colors.white,
        background: colors.paneActive,
        '&:hover': {
            color: colors.white,
            background: colors.paneActive,
        },
    },
    // The group's list opener: a thin arrow on the button's right edge, shown on hover.
    caret: {
        position: 'absolute',
        top: 0,
        right: rem(-9),
        width: rem(11),
        height: '100%',
        padding: 0,
        border: 'none',
        borderRadius: [rem(4), 0, 0, rem(4)],
        background: 'none',
        cursor: 'pointer',
        outline: 'none',
        opacity: 0,
        transition: transition('opacity, background', 0.1),
        // A thin grey chevron (4x7), pointing right; it points left while the list is open.
        '&::after': {
            content: '""',
            position: 'absolute',
            top: '50%',
            left: '50%',
            width: 5,
            height: 5,
            borderTop: `1px solid ${colors.textMuted}`,
            borderRight: `1px solid ${colors.textMuted}`,
            transform: 'translate(-70%, -50%) rotate(45deg)',
        },
        '&:hover, &:focus-visible': {
            opacity: 1,
            background: colors.paneHover,
        },
        [breakpoint(sizes.mobile)]: {
            opacity: 1,
        },
    },
    // While the list is open only the arrow shows (no tab glued to the list's corner).
    caretOpen: {
        opacity: 1,
        background: 'none !important',
        '&::after': {
            transform: 'translate(-30%, -50%) rotate(-135deg)',
        },
    },
    divider: {
        width: rem(36),
        height: 1,
        margin: [rem(6), 0],
        background: colors.paneLine,
        flexShrink: 0,
        [breakpoint(sizes.mobile)]: {
            width: 1,
            height: rem(24),
            margin: [0, rem(4)],
        },
    },
    spacer: {
        flex: 1,
    },
    // The list's frosted box (TradingView, measured): glued to the toolbar, 6px inside, rows 281 wide.
    menuPop: {
        '& .ant-popover-inner': {
            ...tvPopup(),
            padding: [rem(6), rem(6)],
        },
    },
    menu: {
        display: 'flex',
        flexDirection: 'column',
        minWidth: rem(281),
        maxHeight: 'calc(100vh - 80px)',
        overflowY: 'auto',
        scrollbarWidth: 'none',          // TradingView shows no scroll bar here; the wheel still scrolls a long list
        '&::-webkit-scrollbar': {
            display: 'none',
        },
    },
    // TradingView's list sections: an upper-case grey heading, a hairline (6px clear each side) between sections.
    section: {
        display: 'flex',
        flexDirection: 'column',
        '& + &': {
            marginTop: rem(6),
            paddingTop: rem(6),
            borderTop: `1px solid ${POPUP_LINE}`,
        },
    },
    menuTitle: {
        padding: [rem(4), rem(8)],
        fontSize: rem(11),
        lineHeight: rem(16),
        fontWeight: 400,
        textTransform: 'uppercase',
        color: colors.textMuted,
    },
    // A list row: the tool, and on the right its favourite star (shown on hover, always once starred).
    menuRow: {
        display: 'flex',
        alignItems: 'center',
        borderRadius: rem(6),
        '&:hover': {
            background: POPUP_HOVER,
        },
        '&:hover $star': {
            opacity: 1,
        },
        '& $menuItem': {
            flex: 1,
            background: 'transparent',
        },
    },
    star: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: rem(28),
        height: rem(28),
        marginRight: rem(8),
        padding: 0,
        border: 'none',
        borderRadius: rem(4),
        background: 'transparent',
        color: colors.textMuted,
        cursor: 'pointer',
        outline: 'none',
        opacity: 0,
        '&:hover, &:focus-visible': {
            color: colors.text,
            opacity: 1,
        },
        [breakpoint(sizes.mobile)]: {
            opacity: 1,
        },
    },
    starOn: {
        opacity: 1,
        color: FAVORITE,
        '&:hover, &:focus-visible': {
            color: FAVORITE,
        },
    },
    starOnMenu: {
        color: colors.text,          // in the list TradingView's filled star is white
        '&:hover, &:focus-visible': {
            color: colors.white,
        },
    },
    // TradingView's favourite drawings toolbar: floating over the chart, moved by its grip.
    favBar: {
        position: 'fixed',
        left: rem(72),         // first place: the chart's lower left corner, clear of the drawing editor
        bottom: rem(110),
        zIndex: 20,
        display: 'flex',
        alignItems: 'center',
        gap: rem(2),
        padding: rem(3),
        paddingLeft: 0,
        borderRadius: rem(6),
        background: colors.surfaceRaised,
        border: `1px solid ${colors.border}`,
        boxShadow: `0 ${rem(2)} ${rem(10)} ${colors.shadow}`,
    },
    favGrip: {
        alignSelf: 'stretch',
        width: rem(14),
        cursor: 'grab',
        touchAction: 'none',
        // Two columns of three dots.
        backgroundImage: `radial-gradient(circle, ${colors.textMuted} 1px, transparent 1.2px)`,
        backgroundSize: '4px 5px',
        backgroundPosition: 'center',
        backgroundRepeat: 'repeat',
        backgroundClip: 'content-box',
        padding: [rem(9), rem(3)],
        '&:active': {
            cursor: 'grabbing',
        },
    },
    menuItem: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(4),
        height: rem(40),
        padding: [0, rem(8), 0, rem(4)],
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        color: colors.paneIcon,
        fontSize: rem(14),
        whiteSpace: 'nowrap',
        '& svg': {
            flexShrink: 0,
            color: colors.paneIcon,
        },
        textAlign: 'left',
        cursor: 'pointer',
        outline: 'none',
        '&:hover': {
            background: colors.paneHover,
            color: colors.text,
        },
        '& kbd': {
            marginLeft: 'auto',
            fontSize: sizes.tiny,
            color: colors.paneIconDim,
            fontFamily: 'inherit',
        },
    },
    emoji: {
        fontSize: rem(20),
        lineHeight: 1,
    },
    emojiGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(8, 32px)',
        gap: rem(2),
    },
    emojiCell: {
        width: 32,
        height: 32,
        border: 'none',
        borderRadius: rem(4),
        background: 'transparent',
        fontSize: rem(18),
        cursor: 'pointer',
        '&:hover': {
            background: colors.paneHover,
        },
    },
    menuItemActive: {
        background: colors.paneActive,
        color: colors.text,
    },
    menuRowActive: {
        background: colors.paneActive,
        '&:hover': {
            background: colors.paneActive,
        },
        '& $menuItem': {
            color: colors.white,
        },
    },
    // Full screen: the bar floats over the left of the charts and opens from a tab on the edge.
    barFloating: {
        position: 'fixed',
        left: rem(6),
        top: '50%',
        transform: 'translateY(-50%)',
        maxHeight: 'calc(100vh - 96px)',
        zIndex: 30,
        border: `1px solid ${colors.border}`,
        boxShadow: `0 ${rem(2)} ${rem(12)} ${colors.shadow}`,
    },
    barClosed: {
        display: 'none',
    },
    edgeTab: {
        position: 'fixed',
        left: 0,
        top: '50%',
        transform: 'translateY(-50%)',
        zIndex: 31,
        width: rem(16),
        height: rem(48),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 0,
        border: `1px solid ${colors.border}`,
        borderLeft: 'none',
        borderRadius: [0, rem(6), rem(6), 0],
        background: colors.surfaceRaised,
        color: colors.textMuted,
        cursor: 'pointer',
        '& svg': {
            transform: 'rotate(-90deg)',
            transition: 'transform 0.2s ease',
        },
        '&:hover': {
            color: colors.white,
        },
    },
    edgeTabOpen: {
        left: rem(60),
        '& svg': {
            transform: 'rotate(90deg)',
        },
    },
}, {name: 'DrawingToolbar'});
