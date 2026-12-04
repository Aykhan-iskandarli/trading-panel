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
        Select: {
            optionSelectedBg: colors.accentSoft,
        },
    },
};
