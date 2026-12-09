import {createUseStyles} from 'react-jss';
import colors from 'assets/styles/abstracts/color';
import sizes from 'assets/styles/abstracts/sizes';
import {rem} from 'assets/styles/abstracts/functions';

const LIGHT = '#F2F2F2';   // TradingView's light pill (Ok / primary)

// The data page in the look of TradingView's settings window: dark #131313 panels on black,
// light pill for the main action, outlined pills for the rest, quiet 14px text.
export const useDataStyles = createUseStyles({
    page: {
        height: '100%',
        overflowY: 'auto',
        padding: [rem(20), rem(16), rem(48)],
        '@media (max-width: 640px)': {
            padding: [rem(14), rem(10), rem(32)],
        },
        borderRadius: rem(4),
        background: colors.ink,
        color: colors.paneIcon,
        fontSize: rem(14),

        // --- antd controls, TradingView style ---------------------------------------------------
        '& .ant-btn': {
            height: rem(34),
            padding: [0, rem(14)],
            borderRadius: rem(8),
            fontSize: rem(14),
            fontWeight: sizes.weight500,
            boxShadow: 'none',
        },
        '& .ant-btn-sm': {
            height: rem(28),
            padding: [0, rem(12)],
            fontSize: rem(13),
        },
        '& .ant-btn-lg': {
            height: rem(40),
            padding: [0, rem(22)],
            fontSize: rem(15),
            fontWeight: sizes.weight600,
        },
        '& .ant-btn-primary:not(:disabled)': {
            background: LIGHT,
            borderColor: LIGHT,
            color: colors.ink,
            '&:hover, &:focus-visible': {
                background: `${colors.white} !important`,
                borderColor: `${colors.white} !important`,
                color: `${colors.ink} !important`,
            },
        },
        '& .ant-btn-primary:disabled': {
            background: 'rgba(255, 255, 255, 0.06)',
            borderColor: 'transparent',
            color: '#5C5C5C',
        },
        '& .ant-btn-default': {
            background: 'transparent',
            borderColor: '#4A4A4A',
            color: colors.text,
            '&:hover:not(:disabled), &:focus-visible': {
                background: 'rgba(255, 255, 255, 0.06) !important',
                borderColor: `${colors.white} !important`,
                color: `${colors.white} !important`,
            },
        },
        '& .ant-btn-text': {
            color: colors.paneIcon,
            '&:hover:not(:disabled)': {
                background: `${colors.paneHover} !important`,
                color: `${colors.white} !important`,
            },
        },
        '& .ant-input, & .ant-input-affix-wrapper, & .ant-input-number': {
            borderRadius: rem(8),
            borderColor: colors.border,
            background: 'transparent',
            fontSize: rem(14),
            '&:hover': {
                borderColor: '#5C5C5C',
            },
        },
        '& .ant-input-affix-wrapper-focused, & .ant-input-number-focused, & .ant-input:focus': {
            borderColor: `${colors.paneIcon} !important`,
            boxShadow: 'none !important',
        },
        '& .ant-input-affix-wrapper, & .ant-input-number': {
            height: rem(34),
        },
        '& .ant-input-number-input': {
            height: rem(32),
        },

        // --- the stored-data table -------------------------------------------------------------
        '& .ant-table': {
            background: 'transparent',
            fontSize: rem(13),
        },
        '& .ant-table-thead > tr > th': {
            background: 'transparent !important',
            borderBottom: `1px solid ${colors.border} !important`,
            color: colors.textMuted,
            fontSize: rem(12),
            fontWeight: 400,
            '&::before': {
                display: 'none',
            },
        },
        '& .ant-table-tbody > tr > td': {
            height: rem(40),
            borderBottom: '1px solid #1F1F1F !important',
            color: colors.text,
        },
        '& .ant-table-tbody > tr:hover > td': {
            background: 'rgba(255, 255, 255, 0.03) !important',
        },
        '& .ant-table-column-sort': {
            background: 'transparent !important',
        },
        '& .ant-table-column-sorter': {
            color: '#5C5C5C',
        },
        '& .ant-pagination': {
            marginTop: `${rem(16)} !important`,
            marginBottom: '0 !important',
        },
        '& .ant-pagination-item': {
            minWidth: rem(30),
            height: rem(30),
            lineHeight: rem(28),
            borderRadius: rem(8),
            background: 'transparent',
            border: 'none',
            '& a': {
                color: colors.textMuted,
            },
            '&:hover': {
                background: colors.paneHover,
            },
        },
        '& .ant-pagination-item-active': {
            background: `${colors.paneActive} !important`,
            '& a': {
                color: `${colors.white} !important`,
            },
        },
        '& .ant-pagination-prev, & .ant-pagination-next, & .ant-pagination-jump-next, & .ant-pagination-jump-prev': {
            minWidth: rem(30),
            height: rem(30),
            lineHeight: rem(30),
            borderRadius: rem(8),
        },
    },
    inner: {
        maxWidth: rem(1080),
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: rem(16),
    },
    hero: {
        padding: [rem(4), rem(4), rem(8)],
        '& h1': {
            fontSize: rem(26),
            lineHeight: rem(34),
            fontWeight: sizes.weight600,
            color: colors.white,
        },
        '& p': {
            marginTop: rem(6),
            fontSize: rem(14),
            color: colors.textMuted,
        },
    },
}, {name: 'DataPage'});
