import {
    IChartApi,
    IPrimitivePaneRenderer,
    IPrimitivePaneView,
    ISeriesApi,
    ISeriesPrimitive,
    PrimitivePaneViewZOrder,
    SeriesAttachedParameter,
    SeriesType,
    Time,
} from 'lightweight-charts';

// One area between two lines (Bollinger, Keltner, Ichimoku cloud ...) or two fixed levels (RSI band).
export interface IBandArea {
    times: number[];
    upper: (number | null)[] | number;
    lower: (number | null)[] | number;
    color: string;
    colorBelow?: string;    // where upper < lower (Ichimoku: the red cloud)
}

interface IPx {
    x: number;
    a: number;
    b: number;
}

type IDrawTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

class BandRenderer implements IPrimitivePaneRenderer {
    constructor(private readonly source: BandFillPrimitive) {
    }

    draw(target: IDrawTarget): void {
        const {chart, series, areas} = this.source;
        if (!chart || !series || !areas.length) {
            return;
        }
        const scale = chart.timeScale();
        const range = scale.getVisibleLogicalRange();
        target.useMediaCoordinateSpace(({context: ctx, mediaSize}) => {
            for (const area of areas) {
                if (typeof area.upper === 'number' && typeof area.lower === 'number') {
                    const ya = series.priceToCoordinate(area.upper);
                    const yb = series.priceToCoordinate(area.lower);
                    if (ya !== null && yb !== null) {
                        ctx.fillStyle = area.color;
                        ctx.fillRect(0, Math.min(ya, yb), mediaSize.width, Math.abs(yb - ya));
                    }
                    continue;
                }
                const from = Math.max(0, Math.floor(range?.from ?? 0) - 2);
                const to = Math.min(area.times.length - 1, Math.ceil(range?.to ?? area.times.length) + 2);
                let run: IPx[] = [];
                let runUp = true;
                const flush = () => {
                    if (run.length > 1) {
                        ctx.fillStyle = runUp || !area.colorBelow ? area.color : area.colorBelow;
                        ctx.beginPath();
                        run.forEach((p, i) => (i ? ctx.lineTo(p.x, p.a) : ctx.moveTo(p.x, p.a)));
                        for (let i = run.length - 1; i >= 0; i -= 1) {
                            ctx.lineTo(run[i].x, run[i].b);
                        }
                        ctx.closePath();
                        ctx.fill();
                    }
                    run = [];
                };
                for (let i = from; i <= to; i += 1) {
                    const u = Array.isArray(area.upper) ? area.upper[i] : area.upper;
                    const l = Array.isArray(area.lower) ? area.lower[i] : area.lower;
                    const x = scale.timeToCoordinate(area.times[i] as Time);
                    const ya = u === null || u === undefined ? null : series.priceToCoordinate(u);
                    const yb = l === null || l === undefined ? null : series.priceToCoordinate(l);
                    if (x === null || ya === null || yb === null) {
                        flush();
                        continue;
                    }
                    const up = (u as number) >= (l as number);
                    if (area.colorBelow && run.length && up !== runUp) {
                        // the lines cross: close this colour at the crossing, start the other there
                        const last = run[run.length - 1];
                        const d1 = last.a - last.b;
                        const d2 = ya - yb;
                        const t = d1 - d2 === 0 ? 0 : d1 / (d1 - d2);
                        const cross = {x: last.x + (x - last.x) * t, a: last.a + (ya - last.a) * t, b: last.a + (ya - last.a) * t};
                        run.push(cross);
                        flush();
                        run = [cross];
                    }
                    runUp = up;
                    run.push({x, a: ya, b: yb});
                }
                flush();
            }
        });
    }
}

class BandView implements IPrimitivePaneView {
    constructor(private readonly source: BandFillPrimitive) {
    }

    zOrder(): PrimitivePaneViewZOrder {
        return 'bottom';
    }

    renderer(): IPrimitivePaneRenderer {
        return new BandRenderer(this.source);
    }
}

// The fills of one indicator, attached to one of its series (same pane and price scale).
export class BandFillPrimitive implements ISeriesPrimitive<Time> {
    chart: IChartApi | null = null;
    series: ISeriesApi<SeriesType> | null = null;
    areas: IBandArea[] = [];
    private requestUpdate: (() => void) | null = null;
    private readonly views = [new BandView(this)];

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

    set(areas: IBandArea[]): void {
        this.areas = areas;
        this.requestUpdate?.();
    }
}
