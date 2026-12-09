import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';
import {tvDialog} from 'assets/styles/abstracts/dialog';

// TradingView's indicator dialog: title, underlined tabs, plain rows (no lines), Defaults left / Ok right.
export const useIndicatorSettingsStyles = createUseStyles({
    root: {
        ...tvDialog(),
        '& .ant-modal-body': {
            padding: [0, rem(20)],
        },
        '& .ant-tabs-nav': {
            marginBottom: rem(8),
        },
        '& .ant-tabs-tab': {
            padding: [rem(10), 0],
            fontSize: rem(14),
        },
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
    list: {
        display: 'flex',
        flexDirection: 'column',
        maxHeight: '58vh',
        overflowY: 'auto',
        paddingBottom: rem(8),
    },
    row: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: rem(12),
        minHeight: rem(36),
    },
    rowMain: {
        marginBottom: rem(4),
        '& .ant-checkbox-wrapper': {
            fontWeight: sizes.weight600,
        },
    },
    rowOff: {
        opacity: 0.45,
    },
    check: {
        fontSize: rem(14),
        color: colors.text,
    },
    label: {
        flex: 1,
        fontSize: rem(14),
        color: colors.text,
    },
    hint: {
        display: 'block',
        marginTop: rem(2),
        fontSize: sizes.tiny,
        fontWeight: sizes.weight400,
        color: colors.warning,
    },
    control: {
        flexShrink: 0,
        display: 'flex',
        justifyContent: 'flex-end',
    },
    select: {
        minWidth: rem(170),
    },
    number: {
        width: rem(110),
    },
}, {name: 'IndicatorSettings'});
