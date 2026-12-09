import {
    IChartApi,
    IPrimitivePaneRenderer,
    IPrimitivePaneView,
    ISeriesApi,
    ISeriesPrimitive,
    Logical,
    PrimitivePaneViewZOrder,
    SeriesAttachedParameter,
    SeriesType,
    Time,
} from 'lightweight-charts';
import fonts from 'assets/styles/abstracts/fonts';
import {ITechShape} from './types';

type IDrawTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

class ShapesRenderer implements IPrimitivePaneRenderer {
    constructor(private readonly source: TechShapesPrimitive) {
    }

    draw(target: IDrawTarget): void {
        const {chart, series, shapes} = this.source;
        if (!chart || !series || !shapes.length) {
            return;
        }
        const scale = chart.timeScale();
        const x = (i: number) => scale.logicalToCoordinate(i as Logical);
        const y = (p: number) => series.priceToCoordinate(p);
        target.useMediaCoordinateSpace(({context: ctx, mediaSize}) => {
            const right = mediaSize.width;
            ctx.font = `500 10px ${fonts.font}`;
            ctx.textBaseline = 'middle';
            for (const s of shapes) {
                if (s.kind === 'box') {
                    const x1 = x(s.i1);
                    const x2 = s.i2 === null ? right : x(s.i2);
                    const y1 = y(s.top);
                    const y2 = y(s.bottom);
                    if (x1 === null || x2 === null || y1 === null || y2 === null) {
                        continue;
                    }
                    const left = Math.min(x1, x2);
                    const w = Math.max(1, Math.abs(x2 - x1));
                    const top = Math.min(y1, y2);
                    const h = Math.max(1, Math.abs(y2 - y1));
                    ctx.fillStyle = s.fill;
                    ctx.fillRect(left, top, w, h);
                    if (s.border) {
                        ctx.strokeStyle = s.border;
                        ctx.lineWidth = 1;
                        ctx.setLineDash([]);
                        ctx.strokeRect(left + 0.5, top + 0.5, w - 1, h - 1);
                    }
                    if (s.text) {
                        ctx.fillStyle = s.textColor ?? '#D1D4DC';
                        ctx.textAlign = 'right';
                        ctx.fillText(s.text, left + w - 4, top + Math.min(h / 2, 8));
                    }
                } else if (s.kind === 'line') {
                    const x1 = x(s.i1);
                    const x2 = s.i2 === null ? right : x(s.i2);
                    const y1 = y(s.p1);
                    const y2 = y(s.p2);
                    if (x1 === null || x2 === null || y1 === null || y2 === null) {
                        continue;
                    }
                    ctx.strokeStyle = s.color;
                    ctx.lineWidth = s.width ?? 1;
                    ctx.setLineDash(s.dashed ? [4, 3] : []);
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                    if (s.text) {
                        ctx.fillStyle = s.color;
                        ctx.textAlign = 'center';
                        ctx.fillText(s.text, (x1 + x2) / 2, (y1 + y2) / 2 - 7);
                    }
                } else {
                    const lx = x(s.i);
                    const ly = y(s.price);
                    if (lx === null || ly === null) {
                        continue;
                    }
                    ctx.fillStyle = s.color;
                    ctx.textAlign = 'center';
                    ctx.fillText(s.text, lx, ly + (s.below ? 10 : -10));
                }
            }
            ctx.setLineDash([]);
        });
    }
}

class ShapesView implements IPrimitivePaneView {
    constructor(private readonly source: TechShapesPrimitive) {
    }

    zOrder(): PrimitivePaneViewZOrder {
        return 'normal';
    }

    renderer(): IPrimitivePaneRenderer {
        return new ShapesRenderer(this.source);
    }
}

// Boxes, lines and labels of one indicator (by bar index: the chart's logical index is the bar's).
export class TechShapesPrimitive implements ISeriesPrimitive<Time> {
    chart: IChartApi | null = null;
    series: ISeriesApi<SeriesType> | null = null;
    shapes: ITechShape[] = [];
    private requestUpdate: (() => void) | null = null;
    private readonly views = [new ShapesView(this)];

    attached({chart, series, requestUpdate}: SeriesAttachedParameter<Time>): void {
        this.chart = chart;
        this.series = series;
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

    set(shapes: ITechShape[]): void {
        this.shapes = shapes;
        this.requestUpdate?.();
    }
}
