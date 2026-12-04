import {CandlestickSeriesPartialOptions, ChartOptions, ColorType, CrosshairMode, DeepPartial, LineStyle} from 'lightweight-charts';
import colors from 'assets/styles/abstracts/color';
import fonts from 'assets/styles/abstracts/fonts';
import {IChartAppearance} from 'pages/chart/helpers/drawings/drawings';

export const chartOptions: DeepPartial<ChartOptions> = {
    autoSize: true,
    layout: {
        background: {type: ColorType.Solid, color: 'transparent'},
        textColor: colors.textMuted,
        fontFamily: fonts.mono,
        fontSize: 11,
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
    M1: 60, M3: 180, M5: 300, M15: 900, M30: 1800, H1: 3600, H2: 7200, H4: 14400, D: 86400, W: 604800,
};

// Bars per request; older history loads when the view gets this close to the left edge.
export const CANDLES_PAGE_SIZE = 1500;
export const LOAD_MORE_THRESHOLD = 40;
export const INITIAL_VISIBLE_BARS = 160;

// 'default' background = the app's glass panel shows through the chart.
export const DEFAULT_APPEARANCE: IChartAppearance = {
    background: 'default',
    grid: true,
    upColor: colors.bull,
    downColor: colors.bear,
    fibLevels: [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1],
    gann: {levels: [0, 0.5, 1], timeLevels: false, background: false, angles: false},
};
