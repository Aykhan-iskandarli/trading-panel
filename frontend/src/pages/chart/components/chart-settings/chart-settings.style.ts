import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {tvDialog, tvDialogHeading} from 'assets/styles/abstracts/dialog';

// TradingView's Settings window (750×562, measured): title, section list left, rows right,
// Defaults left / Cancel + Ok right.
export const useChartSettingsStyles = createUseStyles({
    root: {
        ...tvDialog(),
    },
    footer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    actions: {
        display: 'flex',
        gap: rem(12),
    },
    layout: {
        display: 'flex',
        height: rem(434),
    },
    nav: {
        width: rem(226),
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: rem(2),
        padding: [rem(10), rem(10), rem(16), rem(20)],
        overflowY: 'auto',
    },
    navItem: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(4),
        height: rem(40),
        padding: [0, rem(12)],
        border: 'none',
        borderRadius: rem(8),
        background: 'transparent',
        color: colors.paneIcon,
        fontSize: rem(14),
        fontWeight: 400,
        textAlign: 'left',
        cursor: 'pointer',
        outline: 'none',
        '& svg': {
            margin: [0, rem(3)],
            flexShrink: 0,
        },
        '&:hover, &:focus-visible': {
            background: colors.paneHover,
        },
    },
    navItemOn: {
        background: `${colors.paneActive} !important`,
        color: colors.white,
        fontWeight: sizes.weight600,
    },
    // One grid per page: labels in a column as wide as the longest, controls lined up after it (TradingView).
    page: {
        flex: 1,
        minWidth: 0,
        display: 'grid',
        gridTemplateColumns: 'max-content 1fr',
        gridAutoRows: 'min-content',
        alignItems: 'center',
        columnGap: rem(24),
        rowGap: rem(16),
        '& > .ant-input': {
            gridColumn: '1 / -1',
        },
        padding: [rem(30), rem(20), rem(16)],
        overflowY: 'auto',
    },
    heading: {
        ...tvDialogHeading(),
        gridColumn: '1 / -1',
        marginTop: rem(16),
        marginBottom: rem(-4),
        '&:first-child': {
            marginTop: 0,
        },
    },
    // Label column, then the controls: TradingView lines the swatches and selects up in one column.
    row: {
        display: 'contents',
        '& > :only-child': {
            gridColumn: '1 / -1',
            minHeight: rem(34),
            display: 'flex',
            alignItems: 'center',
        },
    },
    template: {
        display: 'inline-flex !important',
        alignItems: 'center',
        gap: rem(4),
    },
    lineSelect: {
        width: rem(96),
    },
    sizeSelect: {
        width: rem(72),
    },
    label: {
        fontSize: rem(14),
        color: colors.paneIcon,
    },
    control: {
        display: 'flex',
        alignItems: 'center',
        gap: rem(8),
        minHeight: rem(34),
    },
    select: {
        width: rem(150),
    },
    hint: {
        gridColumn: '1 / -1',
        fontSize: sizes.tiny,
        color: colors.textMuted,
    },
}, {name: 'ChartSettings'});
