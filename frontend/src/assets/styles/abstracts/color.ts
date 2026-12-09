// Flat dark palette in the TradingView manner: solid near-black panels, grey lines, one blue accent,
// TradingView's default candle colours. On `surface`: text 13.9:1, textMuted 6.4:1 (WCAG AA);
// textDim is for non-essential hints only.
const colors = {
    ink: '#000000',
    gap: '#222222',              // the 4px gaps between panels (TradingView dark, measured)
    surface: '#000000',          // panels and the chart: TradingView dark toolbars are pure black
    surfaceRaised: '#131313',    // menus, popovers, inputs (TradingView dark popup)
    surfaceHover: '#222222',
    glass: '#000000',            // was translucent; panels are solid now
    border: '#303030',
    borderStrong: '#434343',

    text: '#DBDBDB',
    textMuted: '#8C8C8C',
    textDim: '#6A6D78',

    accent: '#2962FF',
    accentSoft: 'rgba(41, 98, 255, 0.18)',
    cyan: '#3179F5',             // "on" states of toggles
    cyanSoft: 'rgba(49, 121, 245, 0.16)',

    bull: '#089981',
    bullSoft: 'rgba(8, 153, 129, 0.16)',
    bear: '#F23645',
    bearSoft: 'rgba(242, 54, 69, 0.16)',
    warning: '#FF9800',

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

    // Flat neutral chrome (redesign): solid panels, grey hover, no glass or glow.
    pane: '#000000',
    paneHover: '#222222',        // TradingView dark, read from its CSS: --color-toolbar-button-background-hover
    paneActive: '#303030',       // pressed / selected toolbar button (TradingView: #303030)
    paneLine: '#303030',
    paneIcon: '#B8B8B8',         // toolbar text and icons: --color-toolbar-button-text
    paneIconDim: '#8C8C8C',
    brand: '#2962FF',
    avatar: '#B05EC2',           // the account circle without a photo

    chartGrid: 'rgba(255, 255, 255, 0.06)',
    chartCrosshair: '#9598A1',
    shadow: 'rgba(0, 0, 0, 0.45)',
    white: '#FFFFFF',
};

export const gradients = {
    accent: colors.accent,   // flat: no gradients or glows in the redesign
    glow: 'none',
};

export default colors;
