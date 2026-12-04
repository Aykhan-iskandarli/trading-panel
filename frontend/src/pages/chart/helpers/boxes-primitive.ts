import {
    IChartApi,
    IPrimitivePaneRenderer,
    IPrimitivePaneView,
    ISeriesApi,
    ISeriesPrimitive,
    Logical,
    PrimitivePaneViewZOrder,
    SeriesAttachedParameter,
    Time,
} from 'lightweight-charts';
import fonts from 'assets/styles/abstracts/fonts';
import {indexAtOrBefore} from './bars';

export interface IOverlayBox {
    from: number;          // chart (display) time of the left edge
    to: number;            // chart time of the right edge; may lie beyond the last bar
    top: number;
    bottom: number;
    fill: string;
    line: string;          // border and 50% (CE) line
    label: string;
    labelColor: string;
}

interface IPixelBox {
    x1: number;
    x2: number;
    y1: number;
    y2: number;
    ce: number;
    box: IOverlayBox;
}

type IDrawTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

class BoxesRenderer implements IPrimitivePaneRenderer {
    constructor(private readonly boxes: IPixelBox[]) {
    }

    draw(target: IDrawTarget): void {
        target.useMediaCoordinateSpace(({context: ctx}) => {
            ctx.font = `500 11px ${fonts.font}`;
            ctx.textBaseline = 'top';
            ctx.textAlign = 'right';
            for (const {x1, x2, y1, y2, ce, box} of this.boxes) {
                const left = Math.min(x1, x2);
                const width = Math.max(1, Math.abs(x2 - x1));
                const top = Math.min(y1, y2);
                const height = Math.max(1, Math.abs(y2 - y1));
                ctx.fillStyle = box.fill;
                ctx.fillRect(left, top, width, height);
                ctx.strokeStyle = box.line;
                ctx.globalAlpha = 0.55;
                ctx.lineWidth = 1;
                ctx.strokeRect(left + 0.5, top + 0.5, width - 1, height - 1);
                // 50% (CE) line, dashed like Pine's line.style_dashed
                ctx.globalAlpha = 0.9;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.moveTo(left, Math.round(ce) + 0.5);
                ctx.lineTo(left + width, Math.round(ce) + 0.5);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.globalAlpha = 1;
                if (width > 60 && height > 12) {
                    ctx.fillStyle = box.labelColor;
                    ctx.fillText(box.label, left + width - 4, top + 2);
                }
            }
        });
    }
}

class BoxesView implements IPrimitivePaneView {
    constructor(private readonly source: BoxesPrimitive) {
    }

    zOrder(): PrimitivePaneViewZOrder {
        return 'bottom';
    }

    renderer(): IPrimitivePaneRenderer | null {
        return new BoxesRenderer(this.source.pixels());
    }
}

/**
 * Rectangles with a dashed middle line and a label (SMT-F boxes). Times are converted through
 * logical indexes, so an edge between bars or right of the last bar still lands in the right place.
 */
export class BoxesPrimitive implements ISeriesPrimitive<Time> {
    private chart: IChartApi | null = null;
    private series: ISeriesApi<'Candlestick'> | null = null;
    private requestUpdate: (() => void) | null = null;
    private boxes: IOverlayBox[] = [];
    private times: number[] = [];
    private step = 60;
    private readonly views = [new BoxesView(this)];

    attached({chart, series, requestUpdate}: SeriesAttachedParameter<Time>): void {
        this.chart = chart as IChartApi;
        this.series = series as ISeriesApi<'Candlestick'>;
        this.requestUpdate = requestUpdate;
    }

    detached(): void {
        this.chart = null;
        this.series = null;
        this.requestUpdate = null;
    }

    paneViews(): readonly IPrimitivePaneView[] {
        return this.views;
    }

    // `times`: the chart times of the series' bars (ascending); `step`: bar length in seconds.
    setBoxes(boxes: IOverlayBox[], times: number[], step: number): void {
        this.boxes = boxes;
        this.times = times;
        this.step = step;
        this.requestUpdate?.();
    }

    private logical(time: number): number | null {
        const times = this.times;
        if (!times.length) {
            return null;
        }
        const last = times.length - 1;
        if (time >= times[last]) {
            return last + (time - times[last]) / this.step;
        }
        if (time < times[0]) {
            return -(times[0] - time) / this.step;
        }
        const i = indexAtOrBefore(times, time);
        return i + Math.min(0.999, (time - times[i]) / this.step);
    }

    pixels(): IPixelBox[] {
        if (!this.chart || !this.series) {
            return [];
        }
        const timeScale = this.chart.timeScale();
        const out: IPixelBox[] = [];
        for (const box of this.boxes) {
            const l1 = this.logical(box.from);
            const l2 = this.logical(box.to);
            const x1 = l1 === null ? null : timeScale.logicalToCoordinate(l1 as Logical);
            const x2 = l2 === null ? null : timeScale.logicalToCoordinate(l2 as Logical);
            const y1 = this.series.priceToCoordinate(box.top);
            const y2 = this.series.priceToCoordinate(box.bottom);
            const ce = this.series.priceToCoordinate((box.top + box.bottom) / 2);
            if (x1 === null || x2 === null || y1 === null || y2 === null || ce === null) {
                continue;
            }
            out.push({x1, x2, y1, y2, ce, box});
        }
        return out;
    }
}
