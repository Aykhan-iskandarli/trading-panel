import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import {POPUP_HOVER, POPUP_LINE, tvPopup} from 'assets/styles/abstracts/popup';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

export const useChartMenuStyles = createUseStyles({
    menu: {
        position: 'absolute',
        zIndex: 30,
        minWidth: rem(300),
        maxWidth: rem(380),
        padding: rem(6),
        // TradingView's menus: frosted dark glass, as its tool lists.
        ...tvPopup(),
        fontSize: rem(14),
    },
    // Thin full-width line between the groups.
    group: {
        marginTop: rem(6),
        paddingTop: rem(6),
        borderTop: `1px solid ${POPUP_LINE}`,
        marginLeft: rem(-6),
        marginRight: rem(-6),
        paddingLeft: rem(6),
        paddingRight: rem(6),
    },
    item: {
        width: '100%',
        height: rem(40),
        display: 'flex',
        alignItems: 'center',
        gap: rem(10),
        padding: [0, rem(12), 0, rem(8)],
        border: 'none',
        borderRadius: rem(6),
        background: 'transparent',
        color: colors.text,
        cursor: 'pointer',
        textAlign: 'left',
        fontVariantNumeric: 'tabular-nums',
        whiteSpace: 'nowrap',
        '&:hover:not(:disabled), &:focus-visible': {
            background: POPUP_HOVER,
            outline: 'none',
        },
        '&:disabled': {
            color: colors.textDim,
            cursor: 'not-allowed',
        },
    },
    icon: {
        width: rem(28),
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        color: colors.text,
    },
    label: {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
    },
    hint: {
        marginLeft: 'auto',
        paddingLeft: rem(16),
        fontSize: rem(14),
        color: '#565656',
    },
    fx: {
        fontStyle: 'italic',
        fontWeight: 700,
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: rem(15),
        lineHeight: 1,
    },
    // TradingView: grey chevrons, up for buy, down for sell.
    buy: {
        transform: 'rotate(180deg)',
    },
    sell: {},
    note: {
        padding: [rem(6), rem(16), 0],
        fontSize: sizes.tiny,
        color: colors.textDim,
    },
}, {name: 'ChartMenu'});
