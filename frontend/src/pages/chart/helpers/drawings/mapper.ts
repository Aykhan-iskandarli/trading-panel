import {IChartApi, ISeriesApi, Logical} from 'lightweight-charts';
import {IBar} from '../../chart';
import {IDrawingPoint} from './drawings';

/**
 * Real UTC time + price <-> pane pixels. Time goes through the bar index ("logical"), so a point
 * between two bars, across a weekend gap or right of the last bar still lands where it should.
 */
export class ChartMapper {
    constructor(
        private readonly chart: IChartApi,
        private readonly series: ISeriesApi<'Candlestick'>,
        private readonly bars: () => IBar[],
        private readonly step: () => number,
    ) {
    }

    get barList(): IBar[] {
        return this.bars();
    }

    paneSize(): {width: number; height: number} {
        return this.chart.paneSize(0);
    }

    logical(time: number): number | null {
        const bars = this.bars();
        if (!bars.length) {
            return null;
        }
        const step = this.step();
        const last = bars.length - 1;
        if (time >= bars[last].time) {
            return last + (time - bars[last].time) / step;
        }
        if (time < bars[0].time) {
            return -(bars[0].time - time) / step;
        }
        let lo = 0;
        let hi = last;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (bars[mid].time <= time) {
                lo = mid;
            } else {
                hi = mid - 1;
            }
        }
        const gap = bars[lo + 1] ? bars[lo + 1].time - bars[lo].time : step;
        return lo + Math.min(0.999, (time - bars[lo].time) / gap);
    }

    // Inverse of logical(): whole indexes give the bar's open time exactly.
    timeAt(logical: number): number {
        const bars = this.bars();
        const step = this.step();
        if (!bars.length) {
            return 0;
        }
        const last = bars.length - 1;
        if (logical >= last) {
            return Math.round(bars[last].time + (logical - last) * step);
        }
        if (logical < 0) {
            return Math.round(bars[0].time + logical * step);
        }
        const i = Math.floor(logical);
        const gap = bars[i + 1] ? bars[i + 1].time - bars[i].time : step;
        return Math.round(bars[i].time + (logical - i) * gap);
    }

    x(time: number): number | null {
        const l = this.logical(time);
        return l === null ? null : this.chart.timeScale().logicalToCoordinate(l as Logical);
    }

    y(price: number): number | null {
        return this.series.priceToCoordinate(price);
    }

    logicalAtX(x: number): number | null {
        const l = this.chart.timeScale().coordinateToLogical(x);
        return l === null ? null : (l as number);
    }

    priceAtY(y: number): number | null {
        const p = this.series.coordinateToPrice(y);
        return p === null ? null : (p as number);
    }

    format(price: number): string {
        return this.series.priceFormatter().format(price);
    }

    // Freehand (brush): no snapping, the time keeps its fraction of a bar.
    freePointAt(x: number, y: number): IDrawingPoint | null {
        const l = this.logicalAtX(x);
        const price = this.priceAtY(y);
        return l === null || price === null ? null : {time: this.timeAt(l), price};
    }

    /**
     * The point under the pointer: x snaps to a bar; with the magnet the price snaps to the
     * nearest open / high / low / close of that bar when it is within `magnetPx`.
     */
    pointAt(x: number, y: number, magnet: boolean, magnetPx = 28): IDrawingPoint | null {
        const l = this.logicalAtX(x);
        const price = this.priceAtY(y);
        if (l === null || price === null) {
            return null;
        }
        const index = Math.round(l);
        const point = {time: this.timeAt(index), price};
        const bar = this.bars()[index];
        if (magnet && bar) {
            let best: number | null = null;
            let bestDist = magnetPx;
            for (const value of [bar.open, bar.high, bar.low, bar.close]) {
                const vy = this.y(value);
                if (vy !== null && Math.abs(vy - y) <= bestDist) {
                    bestDist = Math.abs(vy - y);
                    best = value;
                }
            }
            if (best !== null) {
                point.price = best;
            }
        }
        return point;
    }
}
