import {
    IPrimitivePaneRenderer,
    IPrimitivePaneView,
    ISeriesPrimitive,
    ISeriesPrimitiveAxisView,
    PrimitiveHoveredItem,
    PrimitivePaneViewZOrder,
    Time,
} from 'lightweight-charts';
import fonts from 'assets/styles/abstracts/fonts';
import {IDrawing, IHit, ILayout, ILineStyle} from './drawings';
import {ChartMapper} from './mapper';
import {BODY_CURSOR, HANDLE_RADIUS, handleCursor, hitHandle, hitShapes, ILayoutLabels, layoutDrawing, PROFIT_COLOR,
    STOP_COLOR} from './layout';

const ENTRY_COLOR = '#787b86';
import {luminance, visibleOnTf} from './tools';

type IDrawTarget = Parameters<IPrimitivePaneRenderer['draw']>[0];

const DASH: Record<ILineStyle, number[]> = {solid: [], dashed: [6, 4], dotted: [2, 3]};

// TradingView's position stats: hidden until the drawing is clicked (selected).
const unselectedView = (layout: ILayout): ILayout => (
    layout.shapes.some((s) => s.kind === 'text' && s.selectedOnly)
        ? {...layout, shapes: layout.shapes.filter((s) => !(s.kind === 'text' && s.selectedOnly))}
        : layout
);

interface IRenderItem {
    layout: ILayout;
    selected: boolean;
}

// TradingView's handles: a hollow blue ring filled with the chart background.
const HANDLE_COLOR = '#2962ff';

class DrawingsRenderer implements IPrimitivePaneRenderer {
    constructor(private readonly items: IRenderItem[], private readonly handleFill: string) {
    }

    draw(target: IDrawTarget): void {
        target.useMediaCoordinateSpace(({context: ctx}) => {
            for (const {layout, selected} of this.items) {
                for (const s of layout.shapes) {
                    if (s.kind === 'rect') {
                        if (s.fill) {
                            ctx.fillStyle = s.fill;
                            ctx.fillRect(s.x, s.y, s.w, s.h);
                        }
                        if (s.stroke) {
                            ctx.strokeStyle = s.stroke;
                            ctx.lineWidth = s.width;
                            ctx.setLineDash(DASH[s.line]);
                            ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w, s.h);
                        }
                    } else if (s.kind === 'circle' || s.kind === 'poly') {
                        ctx.beginPath();
                        if (s.kind === 'circle') {
                            ctx.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
                        } else {
                            s.points.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
                            ctx.closePath();
                        }
                        if (s.fill) {
                            ctx.fillStyle = s.fill;
                            ctx.fill();
                        }
                        if (s.stroke) {
                            ctx.strokeStyle = s.stroke;
                            ctx.lineWidth = s.width;
                            ctx.setLineDash(DASH[s.line]);
                            ctx.stroke();
                        }
                    } else if (s.kind === 'seg') {
                        ctx.strokeStyle = s.color;
                        ctx.lineWidth = s.width;
                        ctx.setLineDash(DASH[s.line]);
                        ctx.beginPath();
                        ctx.moveTo(s.x1, s.y1);
                        ctx.lineTo(s.x2, s.y2);
                        ctx.stroke();
                    } else {
                        ctx.setLineDash([]);
                        ctx.font = `${s.italic ? 'italic ' : ''}${s.bold ? 600 : 500} ${s.size}px ${fonts.font}`;
                        ctx.textAlign = s.align;
                        ctx.textBaseline = s.baseline;
                        // Several lines (a line break) share one box, like TradingView's position stats.
                        const lines = s.text.split('\n');
                        if (s.bg) {
                            const w = Math.max(...lines.map((t) => ctx.measureText(t).width));
                            const lh = s.size + 4;
                            const h = lines.length * lh + 2;
                            const left = s.align === 'left' ? s.x : s.align === 'right' ? s.x - w : s.x - w / 2;
                            const top = s.baseline === 'top' ? s.y : s.baseline === 'bottom' ? s.y - h : s.y - h / 2;
                            ctx.fillStyle = s.bg;
                            ctx.beginPath();
                            if (s.circle) {
                                ctx.arc(left + w / 2, top + h / 2, Math.max(w, h) / 2 + 2, 0, Math.PI * 2);
                            } else {
                                ctx.roundRect(left - 6, top, w + 12, h, 4);
                            }
                            ctx.fill();
                            ctx.fillStyle = s.color;
                            ctx.textBaseline = 'middle';
                            lines.forEach((t, i) => ctx.fillText(t, s.x, top + 1 + lh * (i + 0.5) + 0.5));
                        } else {
                            ctx.fillStyle = s.color;
                            ctx.fillText(s.text, s.x, s.y);
                        }
                    }
                }
                if (selected) {
                    ctx.setLineDash([]);
                    ctx.lineWidth = 1.5;
                    for (const h of layout.handles) {
                        ctx.beginPath();
                        ctx.arc(h.x, h.y, HANDLE_RADIUS, 0, Math.PI * 2);
                        ctx.fillStyle = this.handleFill;
                        ctx.fill();
                        ctx.strokeStyle = HANDLE_COLOR;
                        ctx.stroke();
                    }
                }
            }
            ctx.setLineDash([]);
        });
    }
}

class DrawingsPaneView implements IPrimitivePaneView {
    constructor(private readonly source: DrawingsPrimitive) {
    }

    zOrder(): PrimitivePaneViewZOrder {
        return 'top';
    }

    renderer(): IPrimitivePaneRenderer | null {
        return new DrawingsRenderer(this.source.renderItems(), this.source.handleFill);
    }
}

class PriceLabel implements ISeriesPrimitiveAxisView {
    constructor(private readonly y: number, private readonly label: string, private readonly color: string) {
    }

    coordinate(): number {
        return this.y;
    }

    text(): string {
        return this.label;
    }

    textColor(): string {
        return luminance(this.color) > 0.6 ? '#131722' : '#ffffff';
    }

    backColor(): string {
        return this.color;
    }

    visible(): boolean {
        return true;
    }

    tickVisible(): boolean {
        return true;
    }
}

/**
 * The user's drawings on one chart. Holds no state of its own beyond what it is given: the
 * drawings, the one being placed (preview), and the selected one. Pixels are recomputed on every
 * paint, so zoom, scroll and new bars move the drawings with the chart.
 */
export class DrawingsPrimitive implements ISeriesPrimitive<Time> {
    private requestUpdate: (() => void) | null = null;
    private drawings: IDrawing[] = [];
    private preview: IDrawing | null = null;
    private selectedId: string | null = null;
    private hideAll = false;
    private tf: string | null = null;   // drawings switched off for this timeframe group are left out
    private hoverable = true;   // off while a tool is drawing or a drawing is dragged
    handleFill = '#131722';      // chart background under the handle rings
    private readonly paneViewList = [new DrawingsPaneView(this)];

    constructor(private readonly mapper: ChartMapper, private labels: ILayoutLabels) {
    }

    attached({requestUpdate}: {requestUpdate: () => void}): void {
        this.requestUpdate = requestUpdate;
    }

    detached(): void {
        this.requestUpdate = null;
    }

    paneViews(): readonly IPrimitivePaneView[] {
        return this.paneViewList;
    }

    update(): void {
        this.requestUpdate?.();
    }

    set(drawings: IDrawing[], preview: IDrawing | null, selectedId: string | null, hideAll: boolean): void {
        this.drawings = drawings;
        this.preview = preview;
        this.selectedId = selectedId;
        this.hideAll = hideAll;
        this.update();
    }

    setTf(tf: string): void {
        this.tf = tf;
        this.update();
    }

    setHandleFill(color: string): void {
        this.handleFill = color;
        this.update();
    }

    setLabels(labels: ILayoutLabels): void {
        this.labels = labels;
        this.update();
    }

    private visible(): IDrawing[] {
        const list = this.hideAll ? [] : this.drawings.filter((d) => !d.hidden && visibleOnTf(d, this.tf));
        return this.preview ? [...list.filter((d) => d.id !== this.preview?.id), this.preview] : list;
    }

    renderItems(): IRenderItem[] {
        const out: IRenderItem[] = [];
        for (const d of this.visible()) {
            const layout = layoutDrawing(d, this.mapper, this.labels);
            if (layout) {
                const selected = d.id === this.selectedId || d === this.preview;
                out.push({layout: selected ? layout : unselectedView(layout), selected});
            }
        }
        return out;
    }

    setHoverable(on: boolean): void {
        this.hoverable = on;
    }

    // The chart asks on every mouse move and sets the cursor itself: one owner, no flicker.
    hitTest(x: number, y: number): PrimitiveHoveredItem | null {
        if (!this.hoverable) {
            return null;
        }
        const hit = this.findAt(x, y);
        if (!hit) {
            return null;
        }
        const type = this.drawings.find((d) => d.id === hit.id)?.type;
        return {
            externalId: hit.id,
            zOrder: 'top',
            cursorStyle: hit.handle !== null && type ? handleCursor(type, hit.handle) : BODY_CURSOR,
            hitTestPriority: hit.handle !== null ? 2 : 0,
            itemType: 'primitive',
        };
    }

    // Topmost drawing under (x, y): the selected one's handles first, then bodies from the top.
    findAt(x: number, y: number): IHit | null {
        const list = this.hideAll ? [] : this.drawings.filter((d) => !d.hidden && visibleOnTf(d, this.tf));
        const selected = list.find((d) => d.id === this.selectedId);
        if (selected) {
            const layout = layoutDrawing(selected, this.mapper, this.labels);
            const handle = layout ? hitHandle(layout, x, y) : null;
            if (handle !== null) {
                return {id: selected.id, handle};
            }
        }
        for (let i = list.length - 1; i >= 0; i -= 1) {
            const layout = layoutDrawing(list[i], this.mapper, this.labels);
            if (!layout) {
                continue;
            }
            const handle = hitHandle(layout, x, y);
            if (handle !== null) {
                return {id: list[i].id, handle};
            }
            if (hitShapes(list[i].id === this.selectedId ? layout : unselectedView(layout), x, y)) {
                return {id: list[i].id, handle: null};
            }
        }
        return null;
    }

    // Horizontal lines and the selected drawing's points get a label on the price scale.
    priceAxisViews(): readonly ISeriesPrimitiveAxisView[] {
        const views: ISeriesPrimitiveAxisView[] = [];
        for (const d of this.visible()) {
            const own = (d.type === 'hline' || d.type === 'hray') && d.options?.priceLabel !== false;
            if (!own && d.id !== this.selectedId && d !== this.preview) {
                continue;
            }
            if (d.type === 'long' || d.type === 'short') {
                // TradingView: entry grey, target green, stop red.
                const o = d.options ?? {};
                const colors = [ENTRY_COLOR, o.stopColor ?? STOP_COLOR, o.profitColor ?? PROFIT_COLOR];
                d.points.slice(0, 3).forEach((p, i) => {
                    const y = this.mapper.y(p.price);
                    if (y !== null) {
                        views.push(new PriceLabel(y, this.mapper.format(p.price), colors[i]));
                    }
                });
                continue;
            }
            const prices = own ? [d.points[0].price] : d.type === 'vline' || d.type === 'text' || d.type === 'emoji' ? []
                // freehand: only its top and bottom, not every point of the path
                : d.type === 'brush' || d.type === 'highlighter'
                    ? [Math.max(...d.points.map((p) => p.price)), Math.min(...d.points.map((p) => p.price))]
                    : d.points.map((p) => p.price);
            for (const price of new Set(prices)) {
                const y = this.mapper.y(price);
                if (y !== null) {
                    views.push(new PriceLabel(y, this.mapper.format(price), d.style.color));
                }
            }
        }
        return views;
    }
}
