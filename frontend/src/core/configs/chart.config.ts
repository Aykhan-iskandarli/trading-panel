import {CandlestickSeriesPartialOptions, ChartOptions, ColorType, CrosshairMode, DeepPartial, LineStyle} from 'lightweight-charts';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import {IChartAppearance} from 'pages/chart/helpers/drawings/drawings';

export const chartOptions: DeepPartial<ChartOptions> = {
    autoSize: true,
    layout: {
        background: {type: ColorType.Solid, color: 'transparent'},
        textColor: colors.paneIcon,   // TradingView's axis labels: #b8b8b8
        fontFamily: fonts.font,   // TradingView's axes use the UI font, not a monospace one
        fontSize: 12,
        // Licence: link to https://www.tradingview.com/ (see frontend/NOTICE).
        attributionLogo: true,
    },
    grid: {
        vertLines: {color: colors.chartGrid},
        horzLines: {color: colors.chartGrid},
    },
    crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {color: colors.chartCrosshair, style: LineStyle.Dashed, labelBackgroundColor: colors.surfaceRaised},
        horzLine: {color: colors.chartCrosshair, style: LineStyle.Dashed, labelBackgroundColor: colors.surfaceRaised},
    },
    rightPriceScale: {
        borderColor: colors.border,
        scaleMargins: {top: 0.12, bottom: 0.08},
        minimumWidth: 72,   // the price axis keeps its width when the symbol changes: the chart does not shift
    },
    timeScale: {
        borderColor: colors.border,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        barSpacing: 7,
    },
};

export const candleOptions: CandlestickSeriesPartialOptions = {
    upColor: colors.bull,
    downColor: colors.bear,
    borderUpColor: colors.bull,
    borderDownColor: colors.bear,
    wickUpColor: colors.bull,
    wickDownColor: colors.bear,
    priceLineVisible: true,
    lastValueVisible: true,
};

export const TF_SECONDS: Record<string, number> = {
    S1: 1, S5: 5, S10: 10, S15: 15, S30: 30, S45: 45,
    M1: 60, M2: 120, M3: 180, M5: 300, M10: 600, M15: 900, M30: 1800, M45: 2700, M90: 5400,
    H1: 3600, H2: 7200, H3: 10800, H4: 14400, H6: 21600, H8: 28800,
    D: 86400, W: 604800,
    // Calendar months (nominal seconds, for ordering): TradingView's 1M 3M 6M 12M
    MN1: 30 * 86400, MN3: 91 * 86400, MN6: 182 * 86400, MN12: 365 * 86400,
};

export const isSecondsTf = (tf: string | null | undefined): boolean => !!tf && /^S\d+$/.test(tf);

// The intervals the toolbar row shows until the user stars others (TradingView's favourites).
export const DEFAULT_TF_FAVORITES = ['M1', 'M3', 'M5', 'M15', 'M30', 'H1', 'H2', 'H4', 'D', 'W'];

// Bars per request; older history loads when the view gets this close to the left edge.
export const CANDLES_PAGE_SIZE = 1500;
export const LOAD_MORE_THRESHOLD = 40;
export const INITIAL_VISIBLE_BARS = 160;

// 'default' background = the app's glass panel shows through the chart.
export const DEFAULT_APPEARANCE: IChartAppearance = {
    background: 'default',
    grid: false,   // off by default: cleaner, above all on a phone; chart settings turn it on
    upColor: colors.bull,
    downColor: colors.bear,
    borderUpColor: colors.bull,
    borderDownColor: colors.bear,
    wickUpColor: colors.bull,
    wickDownColor: colors.bear,
    showBody: true,
    showBorders: true,
    showWick: true,
    fibLevels: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1],
    gann: {levels: [0, 0.5, 1], timeLevels: false, background: false, angles: false},
    precision: null,
    legendTitle: true,
    legendOhlc: true,
    legendChange: true,
    legendVolume: true,
    legendIndicators: true,
    lastPriceLabel: true,
    lastPriceLine: true,
    countdown: true,
    bgType: 'solid',
    background2: '#000000',
    vertGrid: false,
    horzGrid: false,
    vertGridColor: colors.chartGrid,
    horzGridColor: colors.chartGrid,
    crosshairColor: colors.chartCrosshair,
    crosshairStyle: 2,
    watermark: true,
    buySellButtons: true,
    positionsOrders: true,
    symbolLabel: false,
    weekdayLabels: true,
    hour12: false,
    navButtons: 'hover',
    marginTop: 12,
    marginBottom: 8,
    scaleTextColor: colors.paneIcon,
    scaleFontSize: 12,
    scaleLineColor: colors.border,
};

// Footer "auto" button: every chart fits its prices again (window event, the charts listen).
export const AUTO_SCALE_EVENT = 'zen:autoscale';
