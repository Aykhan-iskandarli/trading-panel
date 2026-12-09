import {theme, ThemeConfig} from 'antd';

// Values mirror assets/styles/abstracts/_color.scss — keep both in sync.
export const themeColors = {
    primary: '#0d80f2',
    secondary: '#22c3ff',
    rose: '#ec4899',
    amber: '#f59e0b',
    mainBg: '#05070d',
    cardBg: '#0d1322',
    elevatedBg: '#16203a',
    border: 'rgba(255, 255, 255, 0.07)',
    text: '#e5e7eb',
    textMuted: '#9ca3af',
    textDim: '#6b7280',
    error: '#f43f5e',
    success: '#22c55e',
};

export const themeConfig: ThemeConfig = {
    algorithm: theme.darkAlgorithm,
    token: {
        colorPrimary: themeColors.primary,
        colorInfo: themeColors.primary,
        colorSuccess: themeColors.success,
        colorError: themeColors.error,
        colorWarning: themeColors.amber,
        colorBgBase: themeColors.mainBg,
        colorBgContainer: themeColors.cardBg,
        colorBgElevated: themeColors.elevatedBg,
        colorBorder: themeColors.border,
        colorText: themeColors.text,
        colorTextSecondary: themeColors.textMuted,
        colorTextTertiary: themeColors.textDim,
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        fontSize: 14,
        borderRadius: 10,
    },
    components: {
        Button: {
            controlHeight: 38,
            fontWeight: 600,
            primaryShadow: 'none',
        },
        Input: {
            controlHeight: 38,
        },
        Select: {
            controlHeight: 38,
        },
        Table: {
            headerBg: 'transparent',
            rowHoverBg: 'rgba(255, 255, 255, 0.03)',
        },
        Tabs: {
            horizontalItemPadding: '8px 0',
        },
        Modal: {
            contentBg: themeColors.cardBg,
            headerBg: 'transparent',
        },
        Slider: {
            trackBg: themeColors.primary,
            trackHoverBg: themeColors.primary,
        },
    },
};
