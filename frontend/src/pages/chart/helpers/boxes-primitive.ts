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
import colors from 'assets/styles/abstracts/color';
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
    midColor?: string;     // the CE line's own colour (Pine: solid, while the box border is as faint as its fill)
    label: string;
    labelColor: string;
    labelAlign?: 'right' | 'center';
    labelMiddle?: boolean; // Pine box text: vertically centred, shown however thin the box is (SMT-F)
}

export interface IOverlaySegment {
    from: number;          // chart time of the first point
    to: number;
    y1: number;            // price at `from`
    y2: number;            // price at `to`
    color: string;
    dashed?: boolean;
}

// SD's HTF overlay (Pine f_drawHtfGroup): synthetic candles right of the last bar. `slot` is the
// x position in bars after the chart's last bar (Pine: bar_index + offset).
export interface IHtfCandle {
    slot: number;
    open: number;
    high: number;
    low: number;
    close: number;
    label: string;         // HH:mm under the candle
    group: number;         // which overlay group (main, #2, #3)
    timeStart: number;     // real UTC bucket [timeStart, timeEnd)
    timeEnd: number;
}

export interface IHtfDot {
    slot: number;
    price: number;
    side: 'bull' | 'bear';
    tooltip: string;
}

export interface IHtfOverlay {
    candles: IHtfCandle[];
    dots: IHtfDot[];
    tags: {slot: number; price: number; text: string; group: number}[];   // TF name above the group's high
    lines: {slot: number; slotEnd: number; price: number}[];     // 4H: dashed 0.5 (first TP)
}

export interface IHtfColors {
    up: string;
    down: string;
    text: string;
    dotBull: string;
    dotBear: string;
    tp: string;          // 4H 0.5 line (Pine tpLineColor)
    halfWidth: number;   // Pine candleWidth / 2, in bars each side of the slot
}
const DOT_RADIUS = 3.5;

interface IPixelHtf {
    candles: {x: number; x1: number; x2: number; yo: number; yh: number; yl: number; yc: number; up: boolean; label: string}[];
    dots: {x: number; y: number; dot: IHtfDot}[];
    tags: {x: number; y: number; text: string}[];
    lines: {x1: number; x2: number; y: number}[];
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
    constructor(
        private readonly boxes: IPixelBox[],
        private readonly segments: IPixelSegment[],
        private readonly htf: IPixelHtf,
        private readonly htfColors: IHtfColors,
    ) {
    }

    private drawHtf(ctx: CanvasRenderingContext2D): void {
        const {candles, dots, tags, lines} = this.htf;
        const {up, down, text} = this.htfColors;
        ctx.lineWidth = 1;
        for (const c of candles) {
            const color = c.up ? up : down;
            ctx.strokeStyle = color;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(Math.round(c.x) + 0.5, c.yh);
            ctx.lineTo(Math.round(c.x) + 0.5, c.yl);
            ctx.stroke();
            const top = Math.min(c.yo, c.yc);
            ctx.fillRect(c.x1, top, Math.max(1, c.x2 - c.x1), Math.max(1, Math.abs(c.yc - c.yo)));
        }
        ctx.font = `500 10px ${fonts.mono}`;
        ctx.fillStyle = text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        // Times only when the candles stand far enough apart for them not to overlap (zoomed out: hidden).
        const gap = candles.length > 1 ? Math.abs(candles[1].x - candles[0].x) : Infinity;
        if (candles.length && gap >= ctx.measureText(candles[0].label).width + 6) {
            for (const c of candles) {
                ctx.fillText(c.label, c.x, c.yl + 4);
            }
        }
        ctx.font = `500 10px ${fonts.font}`;
        ctx.textBaseline = 'bottom';
        for (const t of tags) {
            ctx.fillText(t.text, t.x, t.y - 4);
        }
        ctx.strokeStyle = this.htfColors.tp;
        ctx.setLineDash([4, 3]);
        for (const l of lines) {
            ctx.beginPath();
            ctx.moveTo(l.x1, Math.round(l.y) + 0.5);
            ctx.lineTo(l.x2, Math.round(l.y) + 0.5);
            ctx.stroke();
        }
        ctx.setLineDash([]);
        for (const d of dots) {
            ctx.fillStyle = d.dot.side === 'bear' ? this.htfColors.dotBear : this.htfColors.dotBull;
            ctx.beginPath();
            ctx.arc(d.x, d.y, DOT_RADIUS, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    draw(target: IDrawTarget): void {
        target.useMediaCoordinateSpace(({context: ctx}) => {
            ctx.font = `400 10px ${fonts.font}`;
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
                    ctx.strokeStyle = box.midColor ?? box.line;
                    ctx.setLineDash([4, 3]);
                    ctx.beginPath();
                    ctx.moveTo(left, Math.round(ce) + 0.5);
                    ctx.lineTo(left + width, Math.round(ce) + 0.5);
                    ctx.stroke();
                    ctx.setLineDash([]);
                }
                if (box.label && box.labelMiddle && width > 8) {
                    ctx.fillStyle = box.labelColor;
                    ctx.textAlign = 'right';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(box.label, left + width - 4, top + height / 2);
                    ctx.textBaseline = 'top';
                } else if (box.label && width > 24 && height > 12) {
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
            this.drawHtf(ctx);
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
        return new OverlayRenderer(this.source.pixelBoxes(), this.source.pixelSegments(), this.source.pixelHtf(),
            this.source.htfColors);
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
    private htf: IHtfOverlay = {candles: [], dots: [], tags: [], lines: []};
    public htfColors: IHtfColors = {
        up: colors.bull, down: colors.bear, text: colors.textMuted, dotBull: colors.sdBull, dotBear: colors.sdBear,
        tp: '#FFEB3B', halfWidth: 1,
    };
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

    setHtf(htf: IHtfOverlay, htfColors: IHtfColors): void {
        this.htf = htf;
        this.htfColors = htfColors;
        this.requestUpdate?.();
    }

    // x of a slot: `slot` bars after the last bar.
    private slotX(slot: number): number | null {
        if (!this.times.length || !this.chart) {
            return null;
        }
        return this.chart.timeScale().logicalToCoordinate((this.times.length - 1 + slot) as Logical);
    }

    pixelHtf(): IPixelHtf {
        const out: IPixelHtf = {candles: [], dots: [], tags: [], lines: []};
        const series = this.series;
        if (!series) {
            return out;
        }
        const y = (price: number) => series.priceToCoordinate(price);
        for (const c of this.htf.candles) {
            const x = this.slotX(c.slot);
            const x1 = this.slotX(c.slot - this.htfColors.halfWidth);
            const x2 = this.slotX(c.slot + this.htfColors.halfWidth);
            const [yo, yh, yl, yc] = [y(c.open), y(c.high), y(c.low), y(c.close)];
            if (x !== null && x1 !== null && x2 !== null && yo !== null && yh !== null && yl !== null && yc !== null) {
                out.candles.push({x, x1, x2, yo, yh, yl, yc, up: c.close >= c.open, label: c.label});
            }
        }
        for (const dot of this.htf.dots) {
            const x = this.slotX(dot.slot);
            const py = y(dot.price);
            if (x !== null && py !== null) {
                out.dots.push({x, y: py, dot});
            }
        }
        for (const t of this.htf.tags) {
            const x = this.slotX(t.slot);
            const py = y(t.price);
            if (x !== null && py !== null) {
                out.tags.push({x, y: py, text: t.text});
            }
        }
        for (const l of this.htf.lines) {
            const x1 = this.slotX(l.slot);
            const x2 = this.slotX(l.slotEnd);
            const py = y(l.price);
            if (x1 !== null && x2 !== null && py !== null) {
                out.lines.push({x1, x2, y: py});
            }
        }
        return out;
    }

    // The HTF SD dot under the pointer (for its tooltip), in pane pixels.
    htfDotAt(px: number, py: number): {x: number; y: number; dot: IHtfDot} | null {
        let best: {x: number; y: number; dot: IHtfDot} | null = null;
        let bestDist = DOT_RADIUS + 5;
        for (const d of this.pixelHtf().dots) {
            const dist = Math.hypot(d.x - px, d.y - py);
            if (dist <= bestDist) {
                best = d;
                bestDist = dist;
            }
        }
        return best;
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

    // Is a point (pane pixels) on one of the indicator's own objects: an SMT-F box or a line segment?
    // SSMT's quarter boxes fill the background, so they do not count (the chart's menu stays reachable).
    hitAt(x: number, y: number): boolean {
        const inBox = this.pixelBoxes().some(({x1, x2, y1, y2, box}) => box.labelMiddle
            && x >= Math.min(x1, x2) && x <= Math.max(x1, x2) && y >= Math.min(y1, y2) - 2 && y <= Math.max(y1, y2) + 2);
        if (inBox) {
            return true;
        }
        return this.pixelSegments().some(({x1, x2, y1, y2}) => {
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = dx * dx + dy * dy;
            const t = len ? Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / len)) : 0;
            return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) <= 4;
        });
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
