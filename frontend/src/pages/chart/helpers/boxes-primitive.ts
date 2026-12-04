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
    line: string;          // border colour
    showMid?: boolean;     // dashed 50% (CE) line
    label: string;
    labelColor: string;
    labelAlign?: 'right' | 'center';
}

export interface IOverlaySegment {
    from: number;          // chart time of the first point
    to: number;
    y1: number;            // price at `from`
    y2: number;            // price at `to`
    color: string;
    dashed?: boolean;
}

interface IPixelBox {
    x1: number;
    x2: number;
    y1: number;
    y2: number;
    ce: number;
    box: IOverlayBox;
}

interface IPixelSegment {
    x1: number;
    x2: number;
    y1: number;
    y2: number;
    segment: IOverlaySegment;
}

type IDrawTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

class OverlayRenderer implements IPrimitivePaneRenderer {
    constructor(private readonly boxes: IPixelBox[], private readonly segments: IPixelSegment[]) {
    }

    draw(target: IDrawTarget): void {
        target.useMediaCoordinateSpace(({context: ctx}) => {
            ctx.font = `500 11px ${fonts.font}`;
            ctx.textBaseline = 'top';
            for (const {x1, x2, y1, y2, ce, box} of this.boxes) {
                const left = Math.min(x1, x2);
                const width = Math.max(1, Math.abs(x2 - x1));
                const top = Math.min(y1, y2);
                const height = Math.max(1, Math.abs(y2 - y1));
                ctx.fillStyle = box.fill;
                ctx.fillRect(left, top, width, height);
                ctx.strokeStyle = box.line;
                ctx.lineWidth = 1;
                ctx.strokeRect(left + 0.5, top + 0.5, width - 1, height - 1);
                if (box.showMid) {
                    ctx.setLineDash([4, 3]);
                    ctx.beginPath();
                    ctx.moveTo(left, Math.round(ce) + 0.5);
                    ctx.lineTo(left + width, Math.round(ce) + 0.5);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
                if (box.label && width > 24 && height > 12) {
                    ctx.fillStyle = box.labelColor;
                    const center = box.labelAlign === 'center';
                    ctx.textAlign = center ? 'center' : 'right';
                    ctx.fillText(box.label, center ? left + width / 2 : left + width - 4, top + 2);
                }
            }
            ctx.lineWidth = 1.5;
            for (const {x1, x2, y1, y2, segment} of this.segments) {
                ctx.strokeStyle = segment.color;
                ctx.setLineDash(segment.dashed ? [5, 4] : []);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            }
            ctx.setLineDash([]);
        });
    }
}

class OverlayView implements IPrimitivePaneView {
    constructor(private readonly source: BoxesPrimitive) {
    }

    zOrder(): PrimitivePaneViewZOrder {
        return 'bottom';
    }

    renderer(): IPrimitivePaneRenderer | null {
        return new OverlayRenderer(this.source.pixelBoxes(), this.source.pixelSegments());
    }
}

/**
 * Indicator drawings that markers cannot express: boxes (SMT-F, SSMT quarters) and line segments
 * (SMT lines, SSMT levels). Times go through logical indexes, so a point between bars or right of
 * the last bar still lands in the right place.
 */
export class BoxesPrimitive implements ISeriesPrimitive<Time> {
    private chart: IChartApi | null = null;
    private series: ISeriesApi<'Candlestick'> | null = null;
    private requestUpdate: (() => void) | null = null;
    private boxes: IOverlayBox[] = [];
    private segments: IOverlaySegment[] = [];
    private times: number[] = [];
    private step = 60;
    private readonly views = [new OverlayView(this)];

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
    setShapes(boxes: IOverlayBox[], segments: IOverlaySegment[], times: number[], step: number): void {
        this.boxes = boxes;
        this.segments = segments;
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

    private x(time: number): number | null {
        const l = this.logical(time);
        return l === null || !this.chart ? null : this.chart.timeScale().logicalToCoordinate(l as Logical);
    }

    pixelBoxes(): IPixelBox[] {
        if (!this.series) {
            return [];
        }
        const out: IPixelBox[] = [];
        for (const box of this.boxes) {
            const x1 = this.x(box.from);
            const x2 = this.x(box.to);
            const y1 = this.series.priceToCoordinate(box.top);
            const y2 = this.series.priceToCoordinate(box.bottom);
            const ce = this.series.priceToCoordinate((box.top + box.bottom) / 2);
            if (x1 !== null && x2 !== null && y1 !== null && y2 !== null && ce !== null) {
                out.push({x1, x2, y1, y2, ce, box});
            }
        }
        return out;
    }

    pixelSegments(): IPixelSegment[] {
        if (!this.series) {
            return [];
        }
        const out: IPixelSegment[] = [];
        for (const segment of this.segments) {
            const x1 = this.x(segment.from);
            const x2 = this.x(segment.to);
            const y1 = this.series.priceToCoordinate(segment.y1);
            const y2 = this.series.priceToCoordinate(segment.y2);
            if (x1 !== null && x2 !== null && y1 !== null && y2 !== null) {
                out.push({x1, x2, y1, y2, segment});
            }
        }
        return out;
    }
}
