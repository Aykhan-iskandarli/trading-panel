import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {rem} from 'assets/styles/abstracts/functions';
import {POPUP_HOVER, POPUP_LINE, POPUP_SELECTED, tvPopup} from 'assets/styles/abstracts/popup';

// TradingView's interval list: frosted grey, sections with an upper-case title and a fold chevron,
// 32px rows, the chosen one light with black text, a star on the right (filled = shown in the toolbar).
export const useIntervalMenuStyles = createUseStyles({
    menu: {
        ...tvPopup(),
        width: rem(200),
        maxHeight: 'calc(100vh - 90px)',
        overflowY: 'auto',
        padding: rem(6),
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': {
            display: 'none',
        },
    },
    // Inside the phone's bottom sheet: the sheet is the box; 44px rows, stars always visible.
    touch: {
        width: 'auto',
        maxHeight: 'none',
        padding: 0,
        background: 'transparent',
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        boxShadow: 'none',
        '& $row': {
            height: rem(44),
        },
        '& $pick': {
            fontSize: rem(15),
        },
        '& $star': {
            width: rem(44),
            opacity: 1,
            color: '#6A6A6A',
        },
        '& $starOn, & $rowOn $star': {
            color: 'inherit',
        },
        '& $head': {
            height: rem(36),
        },
    },
    section: {
        '& + &': {
            marginTop: rem(6),
            paddingTop: rem(6),
            borderTop: `1px solid ${POPUP_LINE}`,
        },
    },
    head: {
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: rem(28),
        padding: [0, rem(8), 0, rem(10)],
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        color: colors.textMuted,
        fontSize: rem(11),
        letterSpacing: '0.4px',
        textTransform: 'uppercase',
        cursor: 'pointer',
        '&:hover': {
            color: colors.text,
        },
    },
    chevron: {
        transition: 'transform 0.15s',
    },
    chevronOpen: {
        transform: 'rotate(180deg)',
    },
    row: {
        display: 'flex',
        alignItems: 'center',
        height: rem(32),
        borderRadius: rem(6),
        color: '#DBDBDB',
        '&:hover': {
            background: POPUP_HOVER,
        },
        '&:hover $star': {
            opacity: 1,
        },
    },
    rowOn: {
        background: `${POPUP_SELECTED} !important`,
        color: colors.ink,
    },
    rowOff: {
        color: colors.textDim,
    },
    pick: {
        flex: 1,
        height: '100%',
        padding: [0, rem(10)],
        border: 'none',
        background: 'transparent',
        color: 'inherit',
        fontSize: rem(14),
        textAlign: 'left',
        cursor: 'pointer',
        '&:disabled': {
            cursor: 'default',
        },
    },
    star: {
        width: rem(32),
        height: '100%',
        display: 'grid',
        placeItems: 'center',
        padding: 0,
        border: 'none',
        background: 'transparent',
        color: 'inherit',
        opacity: 0,
        cursor: 'pointer',
    },
    starOn: {
        opacity: 1,
    },
}, {name: 'IntervalMenu'});
