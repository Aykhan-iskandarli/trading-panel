import {
    AreaSeries,
    BarSeries,
    BaselineSeries,
    CandlestickData,
    CandlestickSeries,
    IChartApi,
    ISeriesApi,
    LineSeries,
    PriceFormat,
    SeriesType,
    UTCTimestamp,
} from 'lightweight-charts';
import {IChartType} from 'store/store';

type IPoint = CandlestickData<UTCTimestamp>;
type IPriceFormat = PriceFormat;

// TradingView's Heikin Ashi: close = OHLC average, open = middle of the previous HA body.
export const heikinAshi = (points: IPoint[]): IPoint[] => {
    const out: IPoint[] = [];
    points.forEach((p, i) => out.push(nextHeikin(p, i ? out[i - 1] : null)));
    return out;
};

const nextHeikin = (p: IPoint, prev: IPoint | null): IPoint => {
    const close = (p.open + p.high + p.low + p.close) / 4;
    const open = prev ? (prev.open + prev.close) / 2 : (p.open + p.close) / 2;
    return {time: p.time, open, high: Math.max(p.high, open, close), low: Math.min(p.low, open, close), close};
};

interface IColors {
    up: string;
    down: string;
    bodyUp?: string;     // Heikin Ashi: the chart settings' Borders / Wick rows (default: the body colour)
    bodyDown?: string;
    borderUp?: string;
    borderDown?: string;
    wickUp?: string;
    wickDown?: string;
}

/**
 * The chart type the user sees. The candlestick series under it stays (overlays, drawings and the
 * hover read it); for any type but candles / hollow candles it turns invisible and this series
 * draws the prices instead, below everything else.
 */
export class DisplaySeries {
    private series: ISeriesApi<SeriesType> | null = null;
    private type: IChartType = 'candles';
    private points: IPoint[] = [];
    private heikin: IPoint[] = [];
    private colors: IColors = {up: '#089981', down: '#f23645'};
    private format: IPriceFormat | null = null;

    // Settings › Scales and lines: the last price's label on the axis and its line across the chart.
    private lastValue = {lastValueVisible: true, priceLineVisible: true};

    constructor(private readonly chart: IChartApi) {
    }

    setLastValue(label: boolean, line: boolean): void {
        this.lastValue = {lastValueVisible: label, priceLineVisible: line};
        this.series?.applyOptions(this.lastValue);
    }

    // Candles and hollow candles are drawn by the base series itself.
    static drawsItself(type: IChartType): boolean {
        return type === 'candles' || type === 'hollow';
    }

    setType(type: IChartType, colors: IColors): void {
        const same = type === this.type && JSON.stringify(colors) === JSON.stringify(this.colors);
        this.colors = colors;
        if (same && (this.series || DisplaySeries.drawsItself(type))) {
            return;
        }
        this.type = type;
        if (this.series) {
            this.chart.removeSeries(this.series);
            this.series = null;
        }
        if (DisplaySeries.drawsItself(type)) {
            return;
        }
        const {up, down} = colors;
        if (type === 'bars') {
            this.series = this.chart.addSeries(BarSeries, {upColor: up, downColor: down, thinBars: false});
        } else if (type === 'line') {
            this.series = this.chart.addSeries(LineSeries, {color: '#2962ff', lineWidth: 2});
        } else if (type === 'area') {
            this.series = this.chart.addSeries(AreaSeries, {lineColor: '#2962ff', topColor: 'rgba(41, 98, 255, 0.28)',
                bottomColor: 'rgba(41, 98, 255, 0.05)', lineWidth: 2});
        } else if (type === 'baseline') {
            this.series = this.chart.addSeries(BaselineSeries, {topLineColor: up, bottomLineColor: down,
                topFillColor1: 'rgba(8, 153, 129, 0.28)', topFillColor2: 'rgba(8, 153, 129, 0.05)',
                bottomFillColor1: 'rgba(242, 54, 69, 0.05)', bottomFillColor2: 'rgba(242, 54, 69, 0.28)', lineWidth: 2});
        } else {
            const c = this.colors;
            this.series = this.chart.addSeries(CandlestickSeries, {upColor: c.bodyUp ?? up, downColor: c.bodyDown ?? down,
                borderUpColor: c.borderUp ?? up, borderDownColor: c.borderDown ?? down,
                wickUpColor: c.wickUp ?? up, wickDownColor: c.wickDown ?? down});
        }
        this.series.setSeriesOrder(0);   // under the base series' overlays and drawings
        this.series.applyOptions(this.lastValue);
        if (this.format) {
            this.series.applyOptions({priceFormat: this.format});
        }
        this.push();
    }

    setPriceFormat(format: IPriceFormat): void {
        this.format = format;
        this.series?.applyOptions({priceFormat: format});
    }

    setData(points: IPoint[]): void {
        this.points = points;
        this.heikin = this.type === 'heikin' ? heikinAshi(points) : [];
        this.push();
    }

    // A live tick: the newest bar changed or a new one opened.
    update(point: IPoint): void {
        const last = this.points[this.points.length - 1];
        if (last && last.time === point.time) {
            this.points[this.points.length - 1] = point;
        } else if (!last || point.time > last.time) {
            this.points.push(point);
        } else {
            return;   // an older bar: the next full setData redraws it
        }
        if (!this.series) {
            return;
        }
        if (this.type === 'heikin') {
            const i = this.points.length - 1;
            this.heikin[i] = nextHeikin(point, i ? this.heikin[i - 1] ?? null : null);
            this.heikin.length = i + 1;
            this.series.update(this.heikin[i]);
        } else {
            this.series.update(this.shape(point));
        }
    }

    private shape(p: IPoint) {
        return this.type === 'line' || this.type === 'area' || this.type === 'baseline' ? {time: p.time, value: p.close} : p;
    }

    private push(): void {
        if (!this.series) {
            return;
        }
        if (this.type === 'heikin') {
            if (this.heikin.length !== this.points.length) {
                this.heikin = heikinAshi(this.points);
            }
            this.series.setData(this.heikin);
            return;
        }
        if (this.type === 'baseline' && this.points.length) {
            // TradingView's base level: the middle of the prices on screen (here: of the loaded bars).
            const closes = this.points.slice(-300).map((p) => p.close);
            const mid = (Math.max(...closes) + Math.min(...closes)) / 2;
            this.series.applyOptions({baseValue: {type: 'price', price: mid}});
        }
        this.series.setData(this.points.map((p) => this.shape(p)));
    }

    destroy(): void {
        if (this.series) {
            this.chart.removeSeries(this.series);
        }
        this.series = null;
    }
}
