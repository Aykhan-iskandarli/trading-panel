import colors from './color';
import sizes from './sizes';
import {rem} from './functions';

// TradingView's settings window (measured on its dark theme): frosted glass, radius 20, 20px title,
// 18px checkboxes, 32px colour swatches in a bordered frame, 34px selects and pill buttons.
// Spread it into a sheet's root class: `root: {...tvDialog()}`. A function so every sheet gets its own copy.
export const tvDialog = () => ({
    '& .ant-modal-mask': {
        background: 'transparent',
    },
    '& .ant-modal-content': {
        padding: 0,
        overflow: 'hidden',
        borderRadius: rem(20),
        background: 'rgba(19, 19, 19, 0.85)',
        backdropFilter: 'blur(15px) saturate(0.75)',
        boxShadow: `inset 0 0 0 1px rgba(140, 140, 140, 0.1), 0 ${rem(8)} ${rem(32)} ${colors.shadow}`,
    },
    '& .ant-modal-header': {
        margin: 0,
        padding: [rem(17), rem(56), rem(17), rem(20)],
        background: 'transparent',
    },
    '& .ant-modal-title': {
        fontSize: rem(20),
        lineHeight: rem(28),
        fontWeight: sizes.weight600,
        color: colors.paneIcon,
    },
    '& .ant-modal-close': {
        top: rem(20),
        insetInlineEnd: rem(20),
        width: rem(28),
        height: rem(28),
        borderRadius: rem(6),
        color: colors.paneIcon,
        '&:hover': {
            background: colors.paneHover,
            color: colors.white,
        },
    },
    '& .ant-modal-body': {
        padding: 0,
    },
    '& .ant-modal-footer': {
        margin: 0,
        padding: [rem(16), rem(20)],
        borderTop: 'none',
    },
    // Ok: light pill with black text; Cancel and the rest: outlined.
    '& .ant-modal-footer .ant-btn': {
        height: rem(34),
        padding: [0, rem(11)],
        borderRadius: rem(8),
        fontSize: rem(16),
        boxShadow: 'none',
    },
    '& .ant-modal-footer .ant-btn-default': {
        background: 'transparent',
        borderColor: colors.white,
        color: colors.white,
        '&:hover, &:focus-visible': {
            background: 'rgba(255, 255, 255, 0.08)',
            borderColor: colors.white,
            color: colors.white,
        },
    },
    '& .ant-modal-footer .ant-btn-primary': {
        background: '#F2F2F2',
        borderColor: '#F2F2F2',
        color: colors.ink,
        '&:hover, &:focus-visible': {
            background: colors.white,
            borderColor: colors.white,
            color: colors.ink,
        },
    },
    // Template / Defaults: the quiet bordered button bottom left.
    '& .ant-modal-footer .ant-btn-text': {
        border: `1px solid ${colors.border}`,
        fontSize: rem(14),
        color: colors.paneIcon,
        '&:hover, &:focus-visible': {
            background: colors.paneHover,
            color: colors.white,
        },
    },
    // Checked: a light box with a black tick, not the blue accent.
    '& .ant-checkbox-inner': {
        width: rem(18),
        height: rem(18),
        borderRadius: rem(4),
        background: 'transparent',
        borderColor: colors.textMuted,
    },
    '& .ant-checkbox-checked .ant-checkbox-inner, & .ant-checkbox-wrapper:hover .ant-checkbox-checked:not(.ant-checkbox-disabled) .ant-checkbox-inner': {
        background: '#F2F2F2',
        borderColor: '#F2F2F2',
        '&::after': {
            borderColor: colors.ink,
        },
    },
    '& .ant-checkbox-wrapper:hover .ant-checkbox:not(.ant-checkbox-checked) .ant-checkbox-inner': {
        borderColor: colors.paneIcon,
    },
    '& .ant-checkbox-wrapper': {
        fontSize: rem(14),
        color: colors.paneIcon,
        '& .ant-checkbox + span': {
            paddingInline: rem(8),
        },
    },
    '& .ant-color-picker-trigger': {
        width: rem(34),
        minWidth: rem(34),
        height: rem(34),
        padding: rem(4),
        borderRadius: rem(6),
        borderColor: '#555555',
        background: 'transparent',
        '& .ant-color-picker-color-block': {
            width: rem(24),
            height: rem(24),
            borderRadius: rem(3),
        },
    },
    '& .ant-select .ant-select-selector, & .ant-input, & .ant-input-number': {
        borderRadius: `${rem(8)} !important`,
        borderColor: `${colors.border} !important`,
        background: 'transparent !important',
    },
    '& .ant-select:not(.ant-select-sm) .ant-select-selector': {
        height: `${rem(34)} !important`,
        alignItems: 'center',
    },
    '& .ant-tabs-tab': {
        fontSize: rem(14),
        color: colors.paneIcon,
    },
    '& .ant-tabs .ant-tabs-tab.ant-tabs-tab-active .ant-tabs-tab-btn': {
        color: colors.white,
        fontWeight: sizes.weight600,
    },
    '& .ant-tabs .ant-tabs-ink-bar': {
        background: colors.white,
    },
    '& .ant-tabs-nav::before': {
        borderColor: `${colors.border} !important`,
    },
});

// Section heading inside a settings page: "CANDLES", "DATA MODIFICATION".
export const tvDialogHeading = () => ({
    fontSize: rem(11),
    lineHeight: rem(16),
    fontWeight: 400,
    letterSpacing: '0.4px',
    textTransform: 'uppercase' as const,
    color: colors.textMuted,
});
