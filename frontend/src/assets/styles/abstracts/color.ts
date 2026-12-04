// Dark "trading terminal" palette. Text pairs meet WCAG AA on `ink` / `surface`:
// text 15.6:1, textMuted 6.6:1; textDim is for non-essential hints only.
const colors = {
    ink: '#070A12',
    surface: '#0D121D',
    surfaceRaised: '#131A2A',
    surfaceHover: '#1A2336',
    glass: 'rgba(13, 18, 29, 0.72)',
    border: 'rgba(148, 163, 184, 0.12)',
    borderStrong: 'rgba(148, 163, 184, 0.26)',

    text: '#E6EDF7',
    textMuted: '#9AA6BC',
    textDim: '#5F6C84',

    accent: '#7C5CFF',
    accentSoft: 'rgba(124, 92, 255, 0.16)',
    cyan: '#22D3EE',
    cyanSoft: 'rgba(34, 211, 238, 0.14)',

    bull: '#2BD99F',
    bullSoft: 'rgba(43, 217, 159, 0.14)',
    bear: '#FF5C7A',
    bearSoft: 'rgba(255, 92, 122, 0.14)',
    warning: '#FBBF24',

    // Indicator overlays keep the Pine colours, so they read like on TradingView.
    sdBear: '#F23645',                         // color.red
    sdBull: '#4CAF50',                         // color.green
    smtBullFill: 'rgba(33, 150, 243, 0.12)',   // color.new(color.blue, 88)
    smtBullLine: '#2196F3',
    smtBearFill: 'rgba(255, 152, 0, 0.12)',    // color.new(color.orange, 88)
    smtBearLine: '#FF9800',
    // SSMT: Q1 orange, Q2 teal, Q3 gray, Q4 purple at 85% transparency; marks lime / red
    ssmtQ1: 'rgba(255, 152, 0, 0.15)',
    ssmtQ2: 'rgba(8, 153, 129, 0.15)',
    ssmtQ3: 'rgba(120, 123, 134, 0.15)',
    ssmtQ4: 'rgba(156, 39, 176, 0.15)',
    ssmtBorder: 'rgba(120, 123, 134, 0.4)',     // color.new(color.gray, 60)
    ssmtLiveBorder: 'rgba(120, 123, 134, 0.8)', // color.new(color.gray, 20)
    ssmtBull: '#00E676',                        // color.lime
    ssmtBear: '#F23645',
    // SMT (Swing): zsBearCss / zsBullCss
    smtSwingBear: '#FF1100',
    smtSwingBull: '#2157F3',

    chartGrid: 'rgba(148, 163, 184, 0.06)',
    chartCrosshair: 'rgba(154, 166, 188, 0.55)',
    shadow: 'rgba(0, 0, 0, 0.45)',
    white: '#FFFFFF',
};

export const gradients = {
    accent: `linear-gradient(135deg, ${colors.accent} 0%, ${colors.cyan} 100%)`,
    glow: `radial-gradient(60% 60% at 50% 0%, ${colors.accentSoft} 0%, transparent 70%)`,
};

export default colors;
