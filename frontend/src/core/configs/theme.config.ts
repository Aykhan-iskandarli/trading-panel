import {theme, ThemeConfig} from 'antd';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import sizes from 'assets/styles/abstracts/sizes';

export const themeConfig: ThemeConfig = {
    algorithm: theme.darkAlgorithm,
    token: {
        colorPrimary: colors.accent,
        colorInfo: colors.cyan,
        colorSuccess: colors.bull,
        colorError: colors.bear,
        colorWarning: colors.warning,
        colorBgBase: colors.ink,
        colorBgContainer: colors.surface,
        colorBgElevated: colors.surfaceRaised,
        colorBorder: colors.borderStrong,
        colorBorderSecondary: colors.border,
        colorText: colors.text,
        colorTextSecondary: colors.textMuted,
        fontFamily: fonts.font,
        fontSize: sizes.text,
        borderRadius: sizes.radiusSmall,
        motionDurationMid: '0.18s',
    },
    components: {
        Tooltip: {
            colorBgSpotlight: colors.surfaceRaised,
        },
        // TradingView's dark theme has no blue in its controls: light primary buttons with black text,
        // white checkboxes with a black tick, grey selection in menus and lists, grey focus borders.
        Button: {
            colorPrimary: '#F2F2F2',
            colorPrimaryHover: colors.white,
            colorPrimaryActive: '#DBDBDB',
            primaryColor: colors.ink,
            primaryShadow: 'none',
            colorLink: colors.text,
            colorLinkHover: colors.white,
        },
        Checkbox: {
            colorPrimary: '#F2F2F2',
            colorPrimaryHover: colors.white,
            colorPrimaryBorder: colors.paneIcon,
            colorWhite: colors.ink,
        },
        Radio: {
            colorPrimary: '#F2F2F2',
            colorPrimaryHover: colors.white,
            colorWhite: colors.ink,
        },
        Dropdown: {
            colorPrimary: colors.white,
            controlItemBgActive: colors.paneActive,
            controlItemBgActiveHover: '#3A3A3A',
        },
        Menu: {
            colorPrimary: colors.white,
            itemSelectedBg: colors.paneActive,
            itemSelectedColor: colors.white,
        },
        Select: {
            colorPrimary: colors.paneIcon,
            colorPrimaryHover: '#555555',
            optionSelectedBg: colors.paneActive,
            optionSelectedColor: colors.white,
            activeOutlineColor: 'transparent',
        },
        Input: {
            colorPrimary: colors.paneIcon,
            colorPrimaryHover: '#555555',
            activeShadow: 'none',
        },
        InputNumber: {
            colorPrimary: colors.paneIcon,
            colorPrimaryHover: '#555555',
            activeShadow: 'none',
        },
        Tabs: {
            inkBarColor: colors.white,
            itemSelectedColor: colors.white,
            itemHoverColor: colors.white,
            itemActiveColor: colors.white,
        },
        Slider: {
            colorPrimary: '#F2F2F2',
            colorPrimaryBorder: '#F2F2F2',
            colorPrimaryBorderHover: colors.white,
            handleColor: '#F2F2F2',
            handleActiveColor: colors.white,
            trackBg: '#DBDBDB',
            trackHoverBg: colors.white,
        },
        Switch: {
            colorPrimary: '#F2F2F2',
            colorPrimaryHover: colors.white,
            handleBg: colors.ink,
        },
        Segmented: {
            itemSelectedBg: colors.paneActive,
            itemSelectedColor: colors.white,
        },
    },
};
