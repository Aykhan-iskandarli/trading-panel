import {IDrawing, IDrawingPoint, IDrawingType, IHandle, ILayout, IPrimitiveShape} from './drawings';
import {ChartMapper} from './mapper';
import {
    drawingPosition, FIB_OLD_DEFAULT, formatMoney, formatQty, formatSpan, LEVEL_COLORS, positionStats, resolveLevels, withAlpha,
} from './tools';

export interface ILayoutLabels {
    amount: string;      // "Amount"
    pnl: string;         // "PnL"
    openPnl: string;     // "Open PnL"
    qty: string;         // "Qty"
    rr: string;          // "Risk/reward ratio"
    target: string;      // "Target"
    stop: string;        // "Stop"
    closedPnl: string;   // "Closed PnL"
    text: string;        // placeholder of an empty text drawing
}

const GANN_COLORS = ['#787b86', '#ff9800', '#00bcd4', '#4caf50', '#00bcd4', '#ff9800', '#787b86'];
export const PROFIT_COLOR = '#089981';
export const STOP_COLOR = '#f23645';
const NEUTRAL_LABEL = 'rgba(80, 84, 96, 0.95)';
// Tools whose line extends: ray / extended lines are trend lines with the switch on by default.
export const LINE_TYPES: IDrawingType[] = ['trendline', 'ray', 'extended'];
export const lineExtends = (d: IDrawing): {left: boolean; right: boolean} => ({
    left: d.options?.extendLeft ?? d.type === 'extended',
    right: d.options?.extendRight ?? (d.type === 'ray' || d.type === 'extended'),
});

interface IPx {
    x: number;
    y: number;
}

// Far end of the line a -> b, well outside the pane (the canvas clips it).
const extend = (a: IPx, b: IPx, size: number): IPx => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) {
        return b;
    }
    const k = (size * 4) / len;
    return {x: b.x + dx * k, y: b.y + dy * k};
};

// Point labels of the pattern tools (TradingView's names; empty = no label).
const PATTERN_NAMES: Partial<Record<IDrawingType, string[]>> = {
    abc: ['', 'A', 'B', 'C'],
    xabcd: ['X', 'A', 'B', 'C', 'D'],
    abcd: ['A', 'B', 'C', 'D'],
    trianglepattern: ['A', 'B', 'C', 'D'],
    headshoulders: ['', 'Left Shoulder', '', 'Head', '', 'Right Shoulder', ''],
    elliott: ['0', '1', '2', '3', '4', '5'],
    cypher: ['X', 'A', 'B', 'C', 'D'],
    threedrives: ['', '1', '', '2', '', '3', ''],
    elliotttriangle: ['0', 'A', 'B', 'C', 'D', 'E'],
    elliottdouble: ['0', 'W', 'X', 'Y'],
    elliotttriple: ['0', 'W', 'X', 'Y', 'X', 'Z'],
};

export const layoutDrawing = (d: IDrawing, m: ChartMapper, labels: ILayoutLabels): ILayout | null => {
    const px = (p: IDrawingPoint): IPx | null => {
        const x = m.x(p.time);
        const y = m.y(p.price);
        return x === null || y === null ? null : {x, y};
    };
    const pts = d.points.map(px);
    if (pts.some((p) => p === null)) {
        return null;
    }
    const P = pts as IPx[];
    const {color, width, line} = d.style;
    const {width: W, height: H} = m.paneSize();
    const size = W + H;
    const shapes: IPrimitiveShape[] = [];
    let handles: IHandle[] = P.map((p) => ({x: p.x, y: p.y}));
    const seg = (a: IPx, b: IPx, c = color, w = width, l = line, hit = true) => {
        shapes.push({kind: 'seg', x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: c, width: w, line: l, hit});
    };

    const o = d.options ?? {};
    // The drawing's own text (Text tab): colour, size, bold / italic.
    const textShape = (x: number, y: number, align: CanvasTextAlign, baseline: CanvasTextBaseline): IPrimitiveShape | null =>
        (d.text ? {kind: 'text', x, y, text: d.text, color: o.textColor ?? color, align, baseline,
            size: o.fontSize ?? 13, bold: o.bold, italic: o.italic, hit: true} : null);
    const addText = (shape: IPrimitiveShape | null) => {
        if (shape) {
            shapes.push(shape);
        }
    };

    // Price change / % / bars / time between two points (info line, ranges).
    const measure = (a: IDrawingPoint, b: IDrawingPoint) => {
        const change = b.price - a.price;
        const pct = a.price ? (change / a.price) * 100 : 0;
        const la = m.logical(a.time);
        const lb = m.logical(b.time);
        const bars = la === null || lb === null ? null : Math.round(lb - la);
        return {
            up: change >= 0,
            price: `${change >= 0 ? '+' : ''}${m.format(change)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)`,
            time: `${bars === null ? '' : `${bars} bar, `}${formatSpan(b.time - a.time)}`,
        };
    };
    // Arrow head at `to`, pointing away from `from`.
    const head = (from: IPx, to: IPx, c = color, w = width, len = 8 + w * 2) => {
        const ang = Math.atan2(to.y - from.y, to.x - from.x);
        for (const side of [-1, 1]) {
            const a = ang + Math.PI + side * 0.45;
            seg(to, {x: to.x + Math.cos(a) * len, y: to.y + Math.sin(a) * len}, c, w, 'solid', false);
        }
    };
    const label = (x: number, y: number, text: string, bg: string, baseline: CanvasTextBaseline = 'middle',
                   align: CanvasTextAlign = 'center') => {
        shapes.push({kind: 'text', x, y, text, color: '#ffffff', align, baseline, size: 11, bg, hit: true});
    };
    // An elliptic arc as short segments (radians, screen y down); dir -1 mirrors it over the centre line.
    // clip: parts outside this box are left out (Gann square's arcs).
    const arcPath = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, dir = 1, hit = true,
                     c = color, clip?: {x: number; y: number; w: number; h: number}) => {
        const n = Math.min(240, Math.max(12, Math.ceil((Math.abs(to - from) * Math.max(rx, ry)) / 6)));
        let prev: IPx | null = null;
        for (let i = 0; i <= n; i += 1) {
            const a = from + ((to - from) * i) / n;
            const p = {x: cx + rx * Math.cos(a), y: cy + dir * ry * Math.sin(a)};
            if (clip && (p.x < clip.x - 0.5 || p.x > clip.x + clip.w + 0.5 || p.y < clip.y - 0.5 || p.y > clip.y + clip.h + 0.5)) {
                prev = null;
                continue;
            }
            if (prev) {
                seg(prev, p, c, width, line, hit);
            }
            prev = p;
        }
    };

    switch (d.type) {
        case 'infoline': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            const mm = measure(d.points[0], d.points[1]);
            label(P[1].x + 10, P[1].y, `${mm.price}, ${mm.time}`, withAlpha(color, 0.9), 'middle', 'left');
            break;
        }
        case 'trendangle': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            const dir = P[1].x >= P[0].x ? 1 : -1;
            seg(P[0], {x: P[0].x + 70 * dir, y: P[0].y}, withAlpha(color, 0.7), 1, 'dashed', false);
            const deg = (Math.atan2(P[0].y - P[1].y, Math.abs(P[1].x - P[0].x)) * 180) / Math.PI;
            label(P[0].x + 76 * dir, P[0].y, `${deg.toFixed(1)}°`, withAlpha(color, 0.9), 'middle', dir > 0 ? 'left' : 'right');
            break;
        }
        case 'crossline':
            seg({x: 0, y: P[0].y}, {x: W, y: P[0].y});
            seg({x: P[0].x, y: 0}, {x: P[0].x, y: H});
            break;
        case 'channel': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            if (P.length < 3) {
                break;
            }
            // The second line runs through the third point, parallel to the first.
            const t = (P[2].x - P[0].x) / (P[1].x - P[0].x || 1);
            const off = P[2].y - (P[0].y + (P[1].y - P[0].y) * t);
            const a2 = {x: P[0].x, y: P[0].y + off};
            const b2 = {x: P[1].x, y: P[1].y + off};
            shapes.push({kind: 'poly', points: [P[0], P[1], b2, a2], fill: d.style.fill ?? withAlpha(color, 0.12),
                stroke: null, width, line, hit: true});
            seg(a2, b2);
            seg({x: P[0].x, y: P[0].y + off / 2}, {x: P[1].x, y: P[1].y + off / 2}, withAlpha(color, 0.6), 1, 'dashed', false);
            break;
        }
        case 'fibext': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1], withAlpha(color, 0.8), 1, 'dashed');
            if (P.length < 3) {
                break;
            }
            seg(P[1], P[2], withAlpha(color, 0.8), 1, 'dashed');
            // Levels from the third point by the first move (A -> B), like TradingView.
            const [A, B, C] = d.points;
            const opts = {...FIB_OLD_DEFAULT, showPrices: true, showLevels: true, bgOpacity: 0.08, ...o};
            const x1 = opts.extendLeft ? 0 : P[2].x;
            const x2 = opts.extendRight ? W : P[2].x + Math.max(40, Math.abs(P[1].x - P[0].x));
            const rows = resolveLevels(d).filter((l) => l.visible).map((l) => {
                const price = C.price + (B.price - A.price) * l.value;
                return {level: l.value, price, y: m.y(price), color: l.color};
            }).filter((r) => r.y !== null) as {level: number; price: number; y: number; color: string}[];
            const byY = [...rows].sort((u, v) => u.y - v.y);
            if (opts.background) {
                for (let i = 1; i < byY.length; i += 1) {
                    shapes.push({kind: 'rect', x: x1, y: byY[i - 1].y, w: x2 - x1, h: byY[i].y - byY[i - 1].y,
                        fill: withAlpha(byY[i].color, opts.bgOpacity), stroke: null, width: 1, line: 'solid',
                        hit: 'inside'});
                }
            }
            let lastY = -Infinity;
            byY.forEach((r) => {
                seg({x: x1, y: r.y}, {x: x2, y: r.y}, r.color, width, line);
                const parts = [opts.showLevels ? String(r.level) : '', opts.showPrices ? `(${m.format(r.price)})` : '']
                    .filter(Boolean);
                if (parts.length && r.y - lastY >= 12) {
                    lastY = r.y;
                    shapes.push({kind: 'text', x: P[2].x - 6, y: r.y, text: parts.join(' '), color: r.color,
                        align: 'right', baseline: 'middle', size: 11});
                }
            });
            break;
        }
        case 'pricerange':
        case 'daterange':
        case 'datepricerange': {
            if (P.length < 2) {
                break;
            }
            const [a, b] = P;
            const left = Math.min(a.x, b.x);
            const right = Math.max(a.x, b.x);
            const top = Math.min(a.y, b.y);
            const bottom = Math.max(a.y, b.y);
            const mm = measure(d.points[0], d.points[1]);
            // TradingView: blue for a rise, red for a fall (a date range has no direction).
            const c = d.type === 'daterange' || mm.up ? color : '#f23645';
            shapes.push({kind: 'rect', x: left, y: top, w: Math.max(1, right - left), h: Math.max(1, bottom - top),
                fill: withAlpha(c, 0.15), stroke: null, width: 1, line: 'solid', hit: 'inside'});
            const midX = (left + right) / 2;
            const midY = (top + bottom) / 2;
            if (d.type !== 'daterange') {
                seg({x: left, y: a.y}, {x: right, y: a.y}, c, 1, 'solid');
                seg({x: left, y: b.y}, {x: right, y: b.y}, c, 1, 'solid');
                seg({x: midX, y: a.y}, {x: midX, y: b.y}, c, width, 'solid');
                head({x: midX, y: a.y}, {x: midX, y: b.y}, c, width);
            }
            if (d.type !== 'pricerange') {
                seg({x: a.x, y: top}, {x: a.x, y: bottom}, c, 1, 'solid');
                seg({x: b.x, y: top}, {x: b.x, y: bottom}, c, 1, 'solid');
                seg({x: a.x, y: midY}, {x: b.x, y: midY}, c, width, 'solid');
                head({x: a.x, y: midY}, {x: b.x, y: midY}, c, width);
            }
            const text = d.type === 'pricerange' ? mm.price : d.type === 'daterange' ? mm.time : `${mm.price}, ${mm.time}`;
            const below = d.type === 'daterange' || !mm.up;
            label(midX, below ? bottom + 6 : top - 6, text, withAlpha(c, 0.95), below ? 'top' : 'bottom');
            break;
        }
        case 'circle': {
            if (P.length < 2) {
                break;
            }
            shapes.push({kind: 'circle', cx: P[0].x, cy: P[0].y, r: Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y),
                fill: d.style.fill ?? withAlpha(color, 0.15), stroke: color, width, line, hit: true});
            break;
        }
        case 'triangle': {
            if (P.length < 3) {
                if (P.length > 1) {
                    seg(P[0], P[1]);
                }
                break;
            }
            shapes.push({kind: 'poly', points: P, fill: d.style.fill ?? withAlpha(color, 0.15), stroke: color, width,
                line, hit: true});
            break;
        }
        case 'arrow': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            head(P[0], P[1]);
            break;
        }
        case 'callout': {
            const box = P[1] ?? P[0];
            if (P.length > 1) {
                seg(P[0], box, color, 1, 'solid');
            }
            shapes.push({kind: 'text', x: box.x, y: box.y, text: d.text || labels.text,
                color: d.text ? (o.textColor ?? '#ffffff') : withAlpha(o.textColor ?? '#ffffff', 0.6),
                align: 'center', baseline: 'middle', size: o.fontSize ?? 13, bold: o.bold, italic: o.italic,
                bg: withAlpha(color, 0.92), hit: true});
            break;
        }
        case 'pricelabel': {
            const x = P[0].x;
            const y = P[0].y;
            shapes.push({kind: 'poly', points: [{x, y}, {x: x + 6, y: y - 9}, {x: x - 6, y: y - 9}], fill: color,
                stroke: null, width: 1, line: 'solid', hit: true});
            label(x, y - 8, m.format(d.points[0].price), color, 'bottom');
            break;
        }
        case 'arrowup':
        case 'arrowdown': {
            // TradingView's arrow marks: the tip on the point, the shaft away from it.
            const k = d.type === 'arrowup' ? 1 : -1;
            const {x, y} = P[0];
            shapes.push({kind: 'poly', fill: color, stroke: null, width: 1, line: 'solid', hit: true, points: [
                {x, y}, {x: x + 10, y: y + 11 * k}, {x: x + 4, y: y + 11 * k}, {x: x + 4, y: y + 24 * k},
                {x: x - 4, y: y + 24 * k}, {x: x - 4, y: y + 11 * k}, {x: x - 10, y: y + 11 * k},
            ]});
            addText(textShape(x, y + 30 * k, 'center', k > 0 ? 'top' : 'bottom'));
            break;
        }
        case 'trendline':
        case 'ray':
        case 'extended': {
            if (P.length < 2) {
                break;
            }
            const ext = lineExtends(d);
            seg(ext.left ? extend(P[1], P[0], size) : P[0], ext.right ? extend(P[0], P[1], size) : P[1]);
            const above = P[1].y <= P[0].y;
            addText(textShape((P[0].x + P[1].x) / 2, (P[0].y + P[1].y) / 2 - 6, 'center', 'bottom'));
            if (o.stats) {
                const [p0, p1] = d.points;
                const l0 = m.logical(p0.time);
                const l1 = m.logical(p1.time);
                const change = p1.price - p0.price;
                const bars = l0 === null || l1 === null ? null : Math.round(l1 - l0);
                const pct = p0.price ? (change / p0.price) * 100 : 0;
                const text = `${change >= 0 ? '+' : ''}${m.format(change)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)${bars === null ? '' : `, ${bars} bar`}`;
                shapes.push({kind: 'text', x: P[1].x + 8, y: P[1].y + (above ? -10 : 10), text, color: '#ffffff', align: 'left',
                    baseline: 'middle', size: 11, bg: withAlpha(color, 0.85)});
            }
            break;
        }
        case 'hline':
            seg({x: 0, y: P[0].y}, {x: W, y: P[0].y});
            addText(textShape(W - 8, P[0].y - 4, 'right', 'bottom'));
            break;
        case 'hray':
            seg(P[0], {x: Math.max(W, P[0].x) + size, y: P[0].y});
            addText(textShape(P[0].x + 8, P[0].y - 4, 'left', 'bottom'));
            break;
        case 'vline':
            seg({x: P[0].x, y: 0}, {x: P[0].x, y: H});
            addText(textShape(P[0].x + 6, 14, 'left', 'middle'));
            break;
        case 'rect': {
            if (P.length < 2) {
                break;
            }
            const [a, b] = P;
            const left = o.extendLeft ? 0 : Math.min(a.x, b.x);
            const right = o.extendRight ? W : Math.max(a.x, b.x);
            const top = Math.min(a.y, b.y);
            shapes.push({kind: 'rect', x: left, y: top, w: right - left,
                h: Math.abs(b.y - a.y), fill: d.style.fill ?? withAlpha(color, 0.18), stroke: color, width, line,
                hit: 'inside'});
            addText(textShape((Math.min(a.x, b.x) + Math.max(a.x, b.x)) / 2, top + 4, 'center', 'top'));
            handles = [a, b, {x: a.x, y: b.y}, {x: b.x, y: a.y}];
            break;
        }
        case 'text':
            shapes.push({kind: 'text', x: P[0].x, y: P[0].y, text: d.text || labels.text,
                color: d.text ? (o.textColor ?? color) : withAlpha(o.textColor ?? color, 0.5),
                align: 'left', baseline: 'middle', size: o.fontSize ?? 14, bold: o.bold ?? true, italic: o.italic,
                bg: o.textBg || undefined, hit: true});
            break;
        case 'fib': {
            if (P.length < 2) {
                break;
            }
            const opts = {...FIB_OLD_DEFAULT, showPrices: true, showLevels: true, trendLine: true, bgOpacity: 0.08, ...o};
            // 1 at the first point, 0 at the second (TradingView's direction); Reverse swaps them.
            const [a, b] = opts.reverse ? [d.points[1], d.points[0]] : d.points;
            const levels = resolveLevels(d).filter((l) => l.visible);
            const x1 = opts.extendLeft ? 0 : Math.min(P[0].x, P[1].x);
            const x2 = opts.extendRight ? W : Math.max(P[0].x, P[1].x);
            const labelX = opts.labelsRight ? Math.max(P[0].x, P[1].x) + 6 : Math.min(P[0].x, P[1].x) - 6;
            const rows = levels.map((l) => {
                const price = b.price + (a.price - b.price) * l.value;
                return {level: l.value, price, y: m.y(price), color: l.color};
            }).filter((r) => r.y !== null) as {level: number; price: number; y: number; color: string}[];
            if (opts.background) {
                const byY = [...rows].sort((u, v) => u.y - v.y);
                for (let i = 1; i < byY.length; i += 1) {
                    shapes.push({kind: 'rect', x: x1, y: byY[i - 1].y, w: x2 - x1, h: byY[i].y - byY[i - 1].y,
                        fill: withAlpha(byY[i].color, opts.bgOpacity), stroke: null, width: 1, line: 'solid'});
                }
            }
            // grab anywhere between the outer levels
            if (rows.length > 1) {
                const ys = rows.map((r) => r.y);
                const top = Math.min(...ys);
                shapes.push({kind: 'rect', x: Math.min(P[0].x, P[1].x), y: top, w: Math.abs(P[1].x - P[0].x),
                    h: Math.max(...ys) - top, fill: null, stroke: null, width: 1, line: 'solid', hit: 'inside'});
            }
            // Labels from the top down; one that would sit on the previous is left out (clusters).
            let lastY = -Infinity;
            [...rows].sort((u, v) => u.y - v.y).forEach((r) => {
                seg({x: x1, y: r.y}, {x: x2, y: r.y}, r.color, width, line);
                const parts = [opts.showLevels ? String(r.level) : '', opts.showPrices ? `(${m.format(r.price)})` : '']
                    .filter(Boolean);
                if (parts.length && r.y - lastY >= 12) {
                    lastY = r.y;
                    shapes.push({kind: 'text', x: labelX, y: r.y, text: parts.join(' '), color: r.color,
                        align: opts.labelsRight ? 'left' : 'right', baseline: 'middle', size: o.fontSize ?? 11});
                }
            });
            if (opts.trendLine) {
                seg(P[0], P[1], withAlpha(color, 0.8), 1, 'dashed');
            }
            break;
        }
        case 'gann': {
            if (P.length < 2) {
                break;
            }
            const [a, b] = P;
            // Levels run from the first point (0) to the second (1), like TradingView.
            const levels = resolveLevels(d).filter((l) => l.visible);
            const opts = d.options ?? {timeLevels: true, background: true, angles: true};
            const xs = levels.map((l) => a.x + (b.x - a.x) * l.value);
            const ys = levels.map((l) => a.y + (b.y - a.y) * l.value);
            const left = Math.min(a.x, b.x);
            const top = Math.min(a.y, b.y);
            const w = Math.abs(b.x - a.x);
            const h = Math.abs(b.y - a.y);
            const order = [...levels.keys()];
            if (opts.background) {
                const byY = [...order].sort((i, j) => ys[i] - ys[j]);
                for (let k = 1; k < byY.length; k += 1) {
                    const c = d.levelStyles?.length ? levels[byY[k]].color : GANN_COLORS[k % GANN_COLORS.length];
                    shapes.push({kind: 'rect', x: left, y: ys[byY[k - 1]], w, h: ys[byY[k]] - ys[byY[k - 1]],
                        fill: withAlpha(c, 0.08), stroke: null, width: 1, line: 'solid'});
                }
            }
            // Level labels only where they do not run into the previous one (small boxes).
            let lastY = -Infinity;
            [...order].sort((i, j) => ys[i] - ys[j]).forEach((i) => {
                seg({x: a.x, y: ys[i]}, {x: b.x, y: ys[i]}, levels[i].color, width, line);
                if (ys[i] - lastY >= 13) {
                    lastY = ys[i];
                    shapes.push({kind: 'text', x: left - 6, y: ys[i], text: String(levels[i].value), color: levels[i].color,
                        align: 'right', baseline: 'middle', size: 11});
                }
            });
            if (opts.timeLevels) {
                let lastX = -Infinity;
                [...order].sort((i, j) => xs[i] - xs[j]).forEach((i) => {
                    seg({x: xs[i], y: a.y}, {x: xs[i], y: b.y}, levels[i].color, width, line);
                    if (xs[i] - lastX >= 30) {
                        lastX = xs[i];
                        shapes.push({kind: 'text', x: xs[i], y: top - 4, text: String(levels[i].value), color: levels[i].color,
                            align: 'center', baseline: 'bottom', size: 11});
                    }
                });
            }
            if (opts.angles) {
                seg(a, b, withAlpha(color, 0.6), 1, 'dashed', false);
                seg({x: a.x, y: b.y}, {x: b.x, y: a.y}, withAlpha(color, 0.6), 1, 'dashed', false);
            }
            // grab anywhere inside the box
            shapes.push({kind: 'rect', x: left, y: top, w, h, fill: null, stroke: null, width, line, hit: 'inside'});
            handles = [a, b, {x: a.x, y: b.y}, {x: b.x, y: a.y}];
            break;
        }
        case 'long':
        case 'short': {
            if (P.length < 4) {
                break;
            }
            const [entry, stop, target, end] = P;
            const [pe, ps, pt] = [d.points[0].price, d.points[1].price, d.points[2].price];
            const left = Math.min(entry.x, end.x);
            const w = Math.max(2, Math.abs(end.x - entry.x));
            const mid = left + w / 2;
            const profit = o.profitColor ?? PROFIT_COLOR;
            const loss = o.stopColor ?? STOP_COLOR;
            shapes.push({kind: 'rect', x: left, y: Math.min(entry.y, target.y), w, h: Math.abs(target.y - entry.y),
                fill: withAlpha(profit, 0.2), stroke: null, width: 1, line: 'solid', hit: 'inside'});
            shapes.push({kind: 'rect', x: left, y: Math.min(entry.y, stop.y), w, h: Math.abs(stop.y - entry.y),
                fill: withAlpha(loss, 0.2), stroke: null, width: 1, line: 'solid', hit: 'inside'});
            seg({x: left, y: entry.y}, {x: left + w, y: entry.y}, '#9598a1', 1, 'solid');
            // TradingView's stats: account after TP / SL, open PnL at the last close, qty, R:R.
            const long = d.type === 'long';
            const fmtPct = (v: number) => (pe ? ((v / pe) * 100).toFixed(2) : '0.00');
            // TradingView's ticks: the distance in the symbol's smallest price step.
            const decimals = (m.format(pe).split('.')[1] ?? '').length;
            const ticks = (v: number) => Math.round(v * 10 ** decimals).toLocaleString('en-US');
            // How the trade went: the first bar after the entry that reaches the target or the stop
            // closes it; otherwise it is still open at the last close inside the box.
            const endTime = Math.max(d.points[0].time, d.points[3].time);
            let closeTime: number | null = null;
            let closePrice: number | null = null;
            let closed = false;
            for (const bar of m.barList) {
                if (bar.time <= d.points[0].time) {
                    continue;
                }
                if (bar.time > endTime) {
                    break;
                }
                const hitStop = long ? bar.low <= ps : bar.high >= ps;
                const hitTarget = long ? bar.high >= pt : bar.low <= pt;
                closeTime = bar.time;
                if (hitStop || hitTarget) {
                    closePrice = hitStop ? ps : pt;
                    closed = true;
                    break;
                }
                closePrice = bar.close;
            }
            const st = positionStats(long, pe, ps, pt, drawingPosition(d), closePrice);
            const result = st.openPnl;
            if (closeTime !== null && closePrice !== null) {
                const cx = m.x(closeTime);
                const cy = m.y(closePrice);
                if (cx !== null && cy !== null) {
                    // The part of the zone the price has already covered, darker, and the path line.
                    const won = (closePrice - pe) * (long ? 1 : -1) >= 0;
                    shapes.push({kind: 'rect', x: left, y: Math.min(entry.y, cy), w: Math.max(1, cx - left),
                        h: Math.abs(cy - entry.y), fill: withAlpha(won ? profit : loss, 0.25), stroke: null, width: 1,
                        line: 'solid'});
                    seg(entry, {x: cx, y: cy}, '#9598a1', 1, 'dashed', false);
                }
            }
            const targetAbove = target.y < stop.y;
            const zoneText = (name: string, price: number, pnl: number, amount: number) => (o.compact
                ? formatMoney(pnl)
                : `${name}: ${m.format(Math.abs(price - pe))} (${fmtPct(Math.abs(price - pe))}%) ${ticks(Math.abs(price - pe))}, ${labels.amount}: ${formatMoney(amount)}`);
            shapes.push({kind: 'text', x: mid, y: target.y + (targetAbove ? -4 : 4),
                text: zoneText(labels.target, pt, st.targetPnl, st.targetAmount),
                color: '#ffffff', align: 'center', baseline: targetAbove ? 'bottom' : 'top', size: 11, bg: profit, hit: true,
                selectedOnly: true});
            shapes.push({kind: 'text', x: mid, y: stop.y + (targetAbove ? 4 : -4),
                text: zoneText(labels.stop, ps, st.stopPnl, st.stopAmount),
                color: '#ffffff', align: 'center', baseline: targetAbove ? 'top' : 'bottom', size: 11, bg: loss, hit: true,
                selectedOnly: true});
            // Centre: P&L and size over the R:R, on the entry line.
            const centreBg = result === null || result === 0 ? NEUTRAL_LABEL : result > 0 ? profit : loss;
            if (o.compact) {
                shapes.push({kind: 'text', x: mid, y: entry.y, text: st.rr.toFixed(2), color: '#ffffff', align: 'center',
                    baseline: 'middle', size: 11, hit: true, bg: centreBg, selectedOnly: true});
            } else {
                const pnlName = closed ? labels.closedPnl : labels.openPnl;
                const first = `${result === null ? '' : `${pnlName}: ${formatMoney(result)}, `}${labels.qty}: ${formatQty(st.qty)}`;
                shapes.push({kind: 'text', x: mid, y: entry.y, text: `${first}\n${labels.rr}: ${st.rr.toFixed(2)}`,
                    color: '#ffffff', align: 'center', baseline: 'middle', size: 11, hit: true, bg: centreBg,
                    selectedOnly: true});
            }
            handles = [entry, stop, target, end];
            break;
        }
        case 'abc':
        case 'xabcd':
        case 'abcd':
        case 'trianglepattern':
        case 'headshoulders':
        case 'elliott':
        case 'cypher':
        case 'threedrives':
        case 'elliotttriangle':
        case 'elliottdouble':
        case 'elliotttriple': {
            const fill = d.style.fill;
            const tri = (a: number, b: number, c: number) => {
                if (fill && P[a] && P[b] && P[c]) {
                    shapes.push({kind: 'poly', points: [P[a], P[b], P[c]], fill, stroke: null, width: 1, line: 'solid', hit: true});
                }
            };
            // TradingView's dashed ratio lines: |p3 - p2| / |p1 - p0| at the middle of p_from - p_to.
            const ratio = (from: number, to: number, num: [number, number], den: [number, number]) => {
                if (!P[from] || !P[to] || !d.points[num[1]] || !d.points[den[1]]) {
                    return;
                }
                const top = Math.abs(d.points[num[1]].price - d.points[num[0]].price);
                const bottom = Math.abs(d.points[den[1]].price - d.points[den[0]].price);
                seg(P[from], P[to], color, 1, 'dashed', false);
                if (bottom) {
                    label((P[from].x + P[to].x) / 2, (P[from].y + P[to].y) / 2, (top / bottom).toFixed(3), withAlpha(color, 0.85));
                }
            };
            if (d.type === 'xabcd' || d.type === 'cypher') {
                tri(0, 1, 2);
                tri(2, 3, 4);
            } else if (d.type === 'headshoulders') {
                tri(0, 1, 2);
                tri(2, 3, 4);
                tri(4, 5, 6);
            } else if (d.type === 'trianglepattern' && fill && P.length >= 4) {
                shapes.push({kind: 'poly', points: [P[0], P[1], P[3], P[2]], fill, stroke: null, width: 1, line: 'solid', hit: true});
            }
            for (let i = 1; i < P.length; i += 1) {
                seg(P[i - 1], P[i]);
            }
            if (d.type === 'xabcd' || d.type === 'cypher') {
                ratio(0, 2, [1, 2], [0, 1]);
                ratio(1, 3, [2, 3], [1, 2]);
                ratio(2, 4, [3, 4], [2, 3]);
                ratio(0, 4, [1, 4], [0, 1]);
            } else if (d.type === 'abcd') {
                ratio(0, 2, [1, 2], [0, 1]);
                ratio(1, 3, [2, 3], [1, 2]);
            } else if (d.type === 'trianglepattern') {
                if (P.length >= 3) {
                    seg(P[0], P[2], color, width, 'solid', false);
                }
                if (P.length >= 4) {
                    seg(P[1], P[3], color, width, 'solid', false);
                }
            } else if (d.type === 'headshoulders' && P.length >= 5) {
                // neckline through both necks, from the first to the last point's x
                const a = P[2];
                const b = P[4];
                const k = b.x === a.x ? 0 : (b.y - a.y) / (b.x - a.x);
                const x1 = P[0].x;
                const x2 = (P[6] ?? P[4]).x;
                seg({x: x1, y: a.y + (x1 - a.x) * k}, {x: x2, y: a.y + (x2 - a.x) * k}, color, width, 'solid', false);
            }
            const names = PATTERN_NAMES[d.type] ?? [];
            d.points.forEach((p, i) => {
                const name = names[i];
                if (!name || !P[i]) {
                    return;
                }
                const neighbours = [d.points[i - 1], d.points[i + 1]].filter(Boolean).map((n) => n.price);
                const peak = neighbours.every((n) => p.price >= n);
                const circle = name.length <= 2;
                shapes.push({kind: 'text', x: P[i].x, y: P[i].y + (peak ? -16 : 16), text: name, color: '#ffffff',
                    align: 'center', baseline: 'middle', size: 11, bold: true, bg: color, circle});
            });
            break;
        }
        case 'brush':
        case 'highlighter': {
            const w = d.type === 'highlighter' ? width * 3 : width;
            for (let i = 1; i < P.length; i += 1) {
                seg(P[i - 1], P[i], color, w, 'solid', true);
            }
            handles = [];
            break;
        }
        case 'emoji':
            shapes.push({kind: 'text', x: P[0].x, y: P[0].y, text: d.text || '😀', color: '#ffffff', align: 'center',
                baseline: 'middle', size: o.fontSize ?? 32, hit: true});
            break;
        // ---- TradingView's other tools (channels, pitchforks, Fib / Gann family, cycles, shapes, notes) ----
        case 'flattop': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            if (P.length < 3) {
                break;
            }
            const flat = P[2].y;
            shapes.push({kind: 'poly', points: [P[0], P[1], {x: P[1].x, y: flat}, {x: P[0].x, y: flat}],
                fill: d.style.fill ?? withAlpha(color, 0.12), stroke: null, width, line, hit: true});
            seg({x: P[0].x, y: flat}, {x: P[1].x, y: flat});
            handles = [P[0], P[1], {x: P[2].x, y: flat}];
            break;
        }
        case 'disjoint': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            if (P.length < 4) {
                if (P.length === 3) {
                    seg(P[1], P[2], withAlpha(color, 0.5), 1, 'dashed', false);
                }
                break;
            }
            shapes.push({kind: 'poly', points: [P[0], P[1], P[3], P[2]], fill: d.style.fill ?? withAlpha(color, 0.12),
                stroke: null, width, line, hit: true});
            seg(P[2], P[3]);
            break;
        }
        case 'pitchfork':
        case 'schiff':
        case 'modschiff':
        case 'insidepitchfork': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1], color, width, line);
            if (P.length < 3) {
                break;
            }
            const mid = {x: (P[1].x + P[2].x) / 2, y: (P[1].y + P[2].y) / 2};
            // Schiff: the handle moves half way up / down to the first point; modified Schiff: half way both ways.
            const origin = d.type === 'schiff' ? {x: P[0].x, y: (P[0].y + P[1].y) / 2}
                : d.type === 'modschiff' || d.type === 'insidepitchfork' ? {x: (P[0].x + P[1].x) / 2, y: (P[0].y + P[1].y) / 2}
                    : P[0];
            const dir = {x: mid.x - origin.x, y: mid.y - origin.y};
            const len = Math.hypot(dir.x, dir.y) || 1;
            const far = (p: IPx) => ({x: p.x + (dir.x / len) * size * 2, y: p.y + (dir.y / len) * size * 2});
            seg(P[1], P[2], color, width, line);
            if (d.type !== 'pitchfork') {
                seg(P[0], origin, withAlpha(color, 0.6), 1, 'dashed', false);
            }
            const levels = d.type === 'insidepitchfork' ? [0.5, 1] : [1];
            const at = (k: number, side: IPx) => ({x: mid.x + (side.x - mid.x) * k, y: mid.y + (side.y - mid.y) * k});
            const outerA = at(levels[levels.length - 1], P[1]);
            const outerB = at(levels[levels.length - 1], P[2]);
            shapes.push({kind: 'poly', points: [outerA, far(outerA), far(outerB), outerB],
                fill: d.style.fill ?? withAlpha(color, 0.08), stroke: null, width: 1, line: 'solid', hit: false});
            seg(origin, far(mid), color, width, line);
            levels.forEach((k, i) => {
                const c = LEVEL_COLORS[(i + 2) % LEVEL_COLORS.length];
                for (const side of [P[1], P[2]]) {
                    const a = at(k, side);
                    seg(a, far(a), d.type === 'insidepitchfork' ? c : color, width, line);
                }
            });
            break;
        }
        case 'fibchannel': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            if (P.length < 3) {
                break;
            }
            const t = (P[2].x - P[0].x) / (P[1].x - P[0].x || 1);
            const off = P[2].y - (P[0].y + (P[1].y - P[0].y) * t);
            const rows = resolveLevels(d).filter((l) => l.visible);
            const sorted = [...rows].sort((u, v) => u.value - v.value);
            for (let i = 1; i < sorted.length; i += 1) {
                const a = sorted[i - 1].value * off;
                const b = sorted[i].value * off;
                shapes.push({kind: 'poly', points: [{x: P[0].x, y: P[0].y + a}, {x: P[1].x, y: P[1].y + a},
                    {x: P[1].x, y: P[1].y + b}, {x: P[0].x, y: P[0].y + b}],
                fill: withAlpha(sorted[i].color, 0.08), stroke: null, width: 1, line: 'solid', hit: false});
            }
            rows.forEach((l) => {
                const a = {x: P[0].x, y: P[0].y + off * l.value};
                const b = {x: P[1].x, y: P[1].y + off * l.value};
                seg(a, b, l.color, width, line);
                shapes.push({kind: 'text', x: a.x - 6, y: a.y, text: String(l.value), color: l.color, align: 'right',
                    baseline: 'middle', size: 11});
            });
            break;
        }
        case 'fibtimezone':
        case 'cycliclines': {
            if (P.length < 2) {
                break;
            }
            const step = P[1].x - P[0].x;
            const top = Math.min(P[0].y, P[1].y);
            const series = d.type === 'fibtimezone' ? [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233]
                : Array.from({length: 200}, (_, i) => i);
            seg(P[0], P[1], withAlpha(color, 0.6), 1, 'dashed', false);
            series.forEach((n, i) => {
                const x = P[0].x + step * n;
                if (Math.abs(step) < 2 && n > 1) {
                    return;
                }
                if (x < -size || x > W + size) {
                    return;
                }
                const c = d.type === 'fibtimezone' ? LEVEL_COLORS[i % LEVEL_COLORS.length] : color;
                seg({x, y: 0}, {x, y: H}, c, width, line);
                if (d.type === 'fibtimezone') {
                    shapes.push({kind: 'text', x: x + 4, y: Math.max(12, top), text: String(n), color: c, align: 'left',
                        baseline: 'middle', size: 11});
                }
            });
            break;
        }
        case 'timecycles': {
            if (P.length < 2) {
                break;
            }
            const step = Math.abs(P[1].x - P[0].x);
            const r = step / 2;
            const base = P[0].y;
            const up = P[1].y <= P[0].y ? 1 : -1;
            if (step < 4) {
                break;
            }
            const start = P[0].x - Math.ceil(P[0].x / step) * step;
            for (let x0 = start; x0 < W + step; x0 += step) {
                arcPath(x0 + r, base, r, Math.max(r * 0.4, Math.abs(P[1].y - P[0].y)), Math.PI, 2 * Math.PI, up);
            }
            seg({x: 0, y: base}, {x: W, y: base}, withAlpha(color, 0.4), 1, 'dashed', false);
            break;
        }
        case 'sineline': {
            if (P.length < 2) {
                break;
            }
            const half = P[1].x - P[0].x;
            if (Math.abs(half) < 2) {
                seg(P[0], P[1]);
                break;
            }
            const midY = (P[0].y + P[1].y) / 2;
            const amp = (P[0].y - P[1].y) / 2;
            let prev: IPx | null = null;
            for (let x = 0; x <= W + 4; x += 3) {
                const p = {x, y: midY + amp * Math.cos((Math.PI * (x - P[0].x)) / half)};
                if (prev) {
                    seg(prev, p);
                }
                prev = p;
            }
            break;
        }
        case 'fibfan':
        case 'gannfan': {
            if (P.length < 2) {
                break;
            }
            const dx = P[1].x - P[0].x;
            const dy = P[1].y - P[0].y;
            if (d.type === 'gannfan') {
                const ratios: [number, string][] = [[8, '1/8'], [4, '1/4'], [3, '1/3'], [2, '1/2'], [1, '1/1'],
                    [1 / 2, '2/1'], [1 / 3, '3/1'], [1 / 4, '4/1'], [1 / 8, '8/1']];
                ratios.forEach(([k, name], i) => {
                    const c = LEVEL_COLORS[i % LEVEL_COLORS.length];
                    const end = extend(P[0], {x: P[0].x + dx, y: P[0].y + dy * k}, size);
                    seg(P[0], end, c, width, line);
                    const lx = P[0].x + dx * 1.15;
                    shapes.push({kind: 'text', x: lx, y: P[0].y + dy * k * 1.15, text: name, color: c, align: 'center',
                        baseline: 'middle', size: 11});
                });
                break;
            }
            const levels = resolveLevels(d).filter((l) => l.visible);
            shapes.push({kind: 'rect', x: Math.min(P[0].x, P[1].x), y: Math.min(P[0].y, P[1].y), w: Math.abs(dx), h: Math.abs(dy),
                fill: null, stroke: withAlpha(color, 0.5), width: 1, line: 'solid', hit: 'border'});
            levels.forEach((l) => {
                const k = 1 - l.value;
                seg(P[0], extend(P[0], {x: P[1].x, y: P[0].y + dy * k}, size), l.color, width, line);
                seg(P[0], extend(P[0], {x: P[0].x + dx * k, y: P[1].y}, size), l.color, width, line);
                seg({x: P[0].x, y: P[0].y + dy * k}, {x: P[1].x, y: P[0].y + dy * k}, withAlpha(l.color, 0.4), 1, 'solid', false);
                seg({x: P[0].x + dx * k, y: P[0].y}, {x: P[0].x + dx * k, y: P[1].y}, withAlpha(l.color, 0.4), 1, 'solid', false);
                shapes.push({kind: 'text', x: P[1].x + (dx >= 0 ? 6 : -6), y: P[0].y + dy * k, text: String(l.value), color: l.color,
                    align: dx >= 0 ? 'left' : 'right', baseline: 'middle', size: 11});
            });
            break;
        }
        case 'fibtime': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1], withAlpha(color, 0.8), 1, 'dashed');
            if (P.length < 3) {
                break;
            }
            seg(P[1], P[2], withAlpha(color, 0.8), 1, 'dashed');
            const span = P[1].x - P[0].x;
            resolveLevels(d).filter((l) => l.visible).forEach((l) => {
                const x = P[2].x + span * l.value;
                seg({x, y: 0}, {x, y: H}, l.color, width, line);
                shapes.push({kind: 'text', x: x + 4, y: H - 12, text: String(l.value), color: l.color, align: 'left',
                    baseline: 'middle', size: 11});
            });
            break;
        }
        case 'fibcircles':
        case 'fibarcs': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1], withAlpha(color, 0.6), 1, 'dashed');
            const levels = resolveLevels(d).filter((l) => l.visible);
            if (d.type === 'fibcircles') {
                const c = {x: (P[0].x + P[1].x) / 2, y: (P[0].y + P[1].y) / 2};
                const r = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y) / 2;
                levels.forEach((l) => {
                    shapes.push({kind: 'circle', cx: c.x, cy: c.y, r: r * l.value, fill: null, stroke: l.color, width, line,
                        hit: true});
                    shapes.push({kind: 'text', x: c.x, y: c.y - r * l.value - 2, text: String(l.value), color: l.color,
                        align: 'center', baseline: 'bottom', size: 11});
                });
            } else {
                // Half circles round the first point, opening towards the second.
                const r = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y);
                const ang = Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x);
                levels.forEach((l) => {
                    arcPath(P[0].x, P[0].y, r * l.value, r * l.value, ang - Math.PI / 2, ang + Math.PI / 2, 1, true, l.color);
                    shapes.push({kind: 'text', x: P[0].x + Math.cos(ang) * r * l.value, y: P[0].y + Math.sin(ang) * r * l.value,
                        text: String(l.value), color: l.color, align: 'left', baseline: 'bottom', size: 11});
                });
            }
            break;
        }
        case 'fibspiral': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1], withAlpha(color, 0.6), 1, 'dashed');
            const R = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y);
            const a0 = Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x);
            const phi = (1 + Math.sqrt(5)) / 2;
            let prev: IPx | null = null;
            for (let t = -4 * Math.PI; t <= 8 * Math.PI; t += Math.PI / 36) {
                const r = R * phi ** (-(2 * t) / Math.PI);
                if (r > size * 2 || r < 0.5) {
                    prev = null;
                    continue;
                }
                const p = {x: P[0].x + r * Math.cos(a0 + t), y: P[0].y + r * Math.sin(a0 + t)};
                if (prev) {
                    seg(prev, p);
                }
                prev = p;
            }
            break;
        }
        case 'fibwedge':
        case 'sector': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            if (P.length < 3) {
                break;
            }
            const R = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y);
            const a1 = Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x);
            let a2 = Math.atan2(P[2].y - P[0].y, P[2].x - P[0].x);
            if (a2 - a1 > Math.PI) {
                a2 -= 2 * Math.PI;
            } else if (a1 - a2 > Math.PI) {
                a2 += 2 * Math.PI;
            }
            const end = {x: P[0].x + R * Math.cos(a2), y: P[0].y + R * Math.sin(a2)};
            seg(P[0], end);
            handles = [P[0], P[1], end];
            if (d.type === 'sector') {
                const pts: IPx[] = [P[0]];
                for (let i = 0; i <= 48; i += 1) {
                    const a = a1 + ((a2 - a1) * i) / 48;
                    pts.push({x: P[0].x + R * Math.cos(a), y: P[0].y + R * Math.sin(a)});
                }
                shapes.push({kind: 'poly', points: pts, fill: d.style.fill ?? withAlpha(color, 0.15), stroke: color, width, line,
                    hit: true});
                break;
            }
            resolveLevels(d).filter((l) => l.visible).forEach((l) => {
                arcPath(P[0].x, P[0].y, R * l.value, R * l.value, Math.min(a1, a2), Math.max(a1, a2), 1, true, l.color);
                const mid = (a1 + a2) / 2;
                shapes.push({kind: 'text', x: P[0].x + R * l.value * Math.cos(mid), y: P[0].y + R * l.value * Math.sin(mid),
                    text: String(l.value), color: l.color, align: 'center', baseline: 'middle', size: 11});
            });
            break;
        }
        case 'pitchfan': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            if (P.length < 3) {
                break;
            }
            seg(P[1], P[2]);
            seg(P[0], P[2]);
            resolveLevels(d).filter((l) => l.visible).forEach((l) => {
                const target = {x: P[1].x + (P[2].x - P[1].x) * l.value, y: P[1].y + (P[2].y - P[1].y) * l.value};
                seg(P[0], extend(P[0], target, size), l.color, width, line);
            });
            break;
        }
        case 'gannsquare':
        case 'gannsquarefixed': {
            if (P.length < 2) {
                break;
            }
            let [a, b] = P;
            if (d.type === 'gannsquare') {
                // Kept square on screen: the shorter side follows the longer one.
                const s = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
                b = {x: a.x + Math.sign(b.x - a.x || 1) * s, y: a.y + Math.sign(b.y - a.y || 1) * s};
                handles = [a, b];
            }
            const left = Math.min(a.x, b.x);
            const top = Math.min(a.y, b.y);
            const w = Math.abs(b.x - a.x);
            const h = Math.abs(b.y - a.y);
            shapes.push({kind: 'rect', x: left, y: top, w, h, fill: d.style.fill ?? withAlpha(color, 0.06), stroke: color, width,
                line, hit: 'inside'});
            const levels = [0.25, 0.382, 0.5, 0.618, 0.75];
            levels.forEach((k, i) => {
                const c = withAlpha(LEVEL_COLORS[(i + 1) % LEVEL_COLORS.length], 0.8);
                seg({x: left + w * k, y: top}, {x: left + w * k, y: top + h}, c, 1, 'solid', false);
                seg({x: left, y: top + h * k}, {x: left + w, y: top + h * k}, c, 1, 'solid', false);
            });
            seg(a, b, color, 1, 'solid', false);
            seg({x: a.x, y: b.y}, {x: b.x, y: a.y}, color, 1, 'solid', false);
            // Fan from the first corner to the far sides' level points.
            [...levels, 1].forEach((k) => {
                seg(a, {x: b.x, y: a.y + (b.y - a.y) * k}, withAlpha(color, 0.5), 1, 'dashed', false);
                seg(a, {x: a.x + (b.x - a.x) * k, y: b.y}, withAlpha(color, 0.5), 1, 'dashed', false);
            });
            if (d.type === 'gannsquarefixed') {
                [0.5, 1].forEach((k) => arcPath(a.x, a.y, w * k, h * k, 0, Math.PI * 2, 1, false, withAlpha(color, 0.6),
                    {x: left, y: top, w, h}));
            }
            break;
        }
        case 'forecast': {
            if (P.length < 2) {
                break;
            }
            const mm = measure(d.points[0], d.points[1]);
            const c = mm.up ? PROFIT_COLOR : STOP_COLOR;
            seg(P[0], P[1], c, width, 'dashed');
            head(P[0], P[1], c, width);
            shapes.push({kind: 'circle', cx: P[0].x, cy: P[0].y, r: 4, fill: c, stroke: null, width: 1, line: 'solid', hit: true});
            label(P[1].x, P[1].y + (mm.up ? -12 : 12), `${mm.price}`, withAlpha(c, 0.95), mm.up ? 'bottom' : 'top');
            label(P[1].x, P[1].y + (mm.up ? -32 : 32), mm.time, NEUTRAL_LABEL, mm.up ? 'bottom' : 'top');
            break;
        }
        case 'arrowmarker': {
            if (P.length < 2) {
                break;
            }
            // A thick filled arrow from the first point to the second.
            const ang = Math.atan2(P[1].y - P[0].y, P[1].x - P[0].x);
            const len = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y);
            const hw = Math.min(14, Math.max(6, len * 0.12));
            const headLen = Math.min(len * 0.45, hw * 2.4);
            const along = (dist: number, side: number) => ({
                x: P[0].x + Math.cos(ang) * dist - Math.sin(ang) * side,
                y: P[0].y + Math.sin(ang) * dist + Math.cos(ang) * side,
            });
            shapes.push({kind: 'poly', fill: color, stroke: null, width: 1, line: 'solid', hit: true, points: [
                along(0, -hw / 2), along(len - headLen, -hw / 2), along(len - headLen, -hw * 1.2), P[1],
                along(len - headLen, hw * 1.2), along(len - headLen, hw / 2), along(0, hw / 2),
            ]});
            addText(textShape(P[0].x, P[0].y + (P[1].y >= P[0].y ? -10 : 10), 'center', P[1].y >= P[0].y ? 'bottom' : 'top'));
            break;
        }
        case 'rotatedrect': {
            if (P.length < 2) {
                break;
            }
            seg(P[0], P[1]);
            if (P.length < 3) {
                break;
            }
            const dx = P[1].x - P[0].x;
            const dy = P[1].y - P[0].y;
            const len = Math.hypot(dx, dy) || 1;
            const nx = -dy / len;
            const ny = dx / len;
            const dist = (P[2].x - P[0].x) * nx + (P[2].y - P[0].y) * ny;
            const c = {x: P[1].x + nx * dist, y: P[1].y + ny * dist};
            const e = {x: P[0].x + nx * dist, y: P[0].y + ny * dist};
            shapes.push({kind: 'poly', points: [P[0], P[1], c, e], fill: d.style.fill ?? withAlpha(color, 0.15), stroke: color,
                width, line, hit: true});
            handles = [P[0], P[1], {x: (c.x + e.x) / 2, y: (c.y + e.y) / 2}];
            break;
        }
        case 'ellipse': {
            if (P.length < 2) {
                break;
            }
            const cx = (P[0].x + P[1].x) / 2;
            const cy = (P[0].y + P[1].y) / 2;
            const rx = Math.abs(P[1].x - P[0].x) / 2;
            const ry = Math.abs(P[1].y - P[0].y) / 2;
            const pts: IPx[] = [];
            for (let i = 0; i < 72; i += 1) {
                const a = (i / 72) * Math.PI * 2;
                pts.push({x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a)});
            }
            shapes.push({kind: 'poly', points: pts, fill: d.style.fill ?? withAlpha(color, 0.15), stroke: color, width, line,
                hit: true});
            addText(textShape(cx, cy, 'center', 'middle'));
            break;
        }
        case 'arc':
        case 'curve':
        case 'doublecurve': {
            if (P.length < 2) {
                break;
            }
            if (P.length < 3) {
                seg(P[0], P[1]);
                break;
            }
            // Quadratic curves that pass through the third point (its control point is set from it).
            const quad = (a: IPx, b: IPx, through: IPx, n = 40): IPx[] => {
                const ctrl = {x: 2 * through.x - (a.x + b.x) / 2, y: 2 * through.y - (a.y + b.y) / 2};
                return Array.from({length: n + 1}, (_, i) => {
                    const t = i / n;
                    const u = 1 - t;
                    return {x: u * u * a.x + 2 * u * t * ctrl.x + t * t * b.x, y: u * u * a.y + 2 * u * t * ctrl.y + t * t * b.y};
                });
            };
            let pts: IPx[];
            if (d.type === 'doublecurve') {
                const m = {x: (P[0].x + P[1].x) / 2, y: (P[0].y + P[1].y) / 2};
                const q1 = {x: (P[0].x + m.x) / 2 + (P[2].x - m.x) / 2, y: (P[0].y + m.y) / 2 + (P[2].y - m.y) / 2};
                const q2 = {x: (m.x + P[1].x) / 2 - (P[2].x - m.x) / 2, y: (m.y + P[1].y) / 2 - (P[2].y - m.y) / 2};
                pts = [...quad(P[0], m, q1, 24), ...quad(m, P[1], q2, 24).slice(1)];
            } else {
                pts = quad(P[0], P[1], P[2]);
            }
            if (d.type === 'arc') {
                shapes.push({kind: 'poly', points: pts, fill: d.style.fill ?? withAlpha(color, 0.15), stroke: null, width, line,
                    hit: true});
            }
            for (let i = 1; i < pts.length; i += 1) {
                seg(pts[i - 1], pts[i]);
            }
            break;
        }
        case 'note':
        case 'comment':
        case 'pin':
        case 'signpost':
        case 'flagmark': {
            const {x, y} = P[0];
            const text = d.text || (d.type === 'flagmark' ? '' : labels.text);
            const dim = !d.text;
            const textColor = o.textColor ?? '#ffffff';
            const fontSize = o.fontSize ?? 13;
            if (d.type === 'flagmark') {
                seg({x, y}, {x, y: y - 26}, color, 2, 'solid');
                shapes.push({kind: 'poly', fill: color, stroke: null, width: 1, line: 'solid', hit: true, points: [
                    {x, y: y - 26}, {x: x + 16, y: y - 26}, {x: x + 12, y: y - 21}, {x: x + 16, y: y - 16}, {x, y: y - 16},
                ]});
                break;
            }
            if (d.type === 'pin') {
                shapes.push({kind: 'poly', fill: color, stroke: null, width: 1, line: 'solid', hit: true, points: [
                    {x, y}, {x: x - 7, y: y - 14}, {x: x + 7, y: y - 14},
                ]});
                shapes.push({kind: 'circle', cx: x, cy: y - 18, r: 8, fill: color, stroke: null, width: 1, line: 'solid', hit: true});
                shapes.push({kind: 'circle', cx: x, cy: y - 18, r: 3, fill: '#ffffff', stroke: null, width: 1, line: 'solid'});
                if (d.text) {
                    shapes.push({kind: 'text', x, y: y - 32, text: d.text, color: textColor, align: 'center', baseline: 'bottom',
                        size: fontSize, bold: o.bold, italic: o.italic, bg: withAlpha('#131313', 0.92), border: color, hit: true});
                }
                break;
            }
            if (d.type === 'signpost') {
                seg({x, y}, {x, y: y - 36}, color, 1, 'solid');
                shapes.push({kind: 'circle', cx: x, cy: y, r: 3, fill: color, stroke: null, width: 1, line: 'solid', hit: true});
                shapes.push({kind: 'text', x, y: y - 36, text, color: dim ? withAlpha(textColor, 0.6) : textColor, align: 'center',
                    baseline: 'bottom', size: fontSize, bold: o.bold, italic: o.italic, bg: withAlpha(color, 0.92), hit: true});
                break;
            }
            if (d.type === 'comment') {
                shapes.push({kind: 'poly', fill: withAlpha(color, 0.92), stroke: null, width: 1, line: 'solid', hit: true, points: [
                    {x, y}, {x: x + 4, y: y - 9}, {x: x + 12, y: y - 9},
                ]});
                shapes.push({kind: 'text', x: x + 2, y: y - 8, text, color: dim ? withAlpha(textColor, 0.6) : textColor, align: 'left',
                    baseline: 'bottom', size: fontSize, bold: o.bold, italic: o.italic, bg: withAlpha(color, 0.92), hit: true});
                break;
            }
            // note: a marker on the point and its text beside it
            shapes.push({kind: 'circle', cx: x, cy: y, r: 9, fill: color, stroke: null, width: 1, line: 'solid', hit: true});
            shapes.push({kind: 'text', x, y, text: 'i', color: '#ffffff', align: 'center', baseline: 'middle', size: 12, bold: true});
            shapes.push({kind: 'text', x: x + 14, y, text, color: dim ? withAlpha(textColor, 0.6) : textColor, align: 'left',
                baseline: 'middle', size: fontSize, bold: o.bold, italic: o.italic, bg: withAlpha('#131313', 0.92), border: color,
                hit: true});
            break;
        }
        case 'pricenote': {
            const a = P[0];
            const b = P[1] ?? {x: a.x + 40, y: a.y - 30};
            seg(a, b, color, width, line);
            shapes.push({kind: 'circle', cx: a.x, cy: a.y, r: 3, fill: color, stroke: null, width: 1, line: 'solid', hit: true});
            label(b.x, b.y, m.format(d.points[0].price), withAlpha(color, 0.95), b.y <= a.y ? 'bottom' : 'top');
            break;
        }
        default:
            break;
    }
    return {shapes, handles};
};

// ---- hit testing ---------------------------------------------------------------------------------

const distToSegment = (px: number, py: number, x1: number, y1: number, x2: number, y2: number): number => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2)) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};

export const HIT_PX = 6;
export const HANDLE_RADIUS = 5;

const insidePoly = (pts: {x: number; y: number}[], x: number, y: number): boolean => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
        const a = pts[i];
        const b = pts[j];
        if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
            inside = !inside;
        }
    }
    return inside;
};

export const hitShapes = (layout: ILayout, x: number, y: number): boolean => layout.shapes.some((s) => {
    if (s.kind === 'circle') {
        return !!s.hit && Math.hypot(x - s.cx, y - s.cy) <= s.r + HIT_PX;
    }
    if (s.kind === 'poly') {
        if (!s.hit) {
            return false;
        }
        const edge = s.points.some((a, i) => {
            const b = s.points[(i + 1) % s.points.length];
            return distToSegment(x, y, a.x, a.y, b.x, b.y) <= HIT_PX;
        });
        return edge || insidePoly(s.points, x, y);
    }
    if (s.kind === 'seg') {
        return s.hit !== false && distToSegment(x, y, s.x1, s.y1, s.x2, s.y2) <= HIT_PX + s.width / 2;
    }
    if (s.kind === 'rect') {
        if (!s.hit) {
            return false;
        }
        const inside = x >= s.x - HIT_PX && x <= s.x + s.w + HIT_PX && y >= s.y - HIT_PX && y <= s.y + s.h + HIT_PX;
        if (s.hit === 'inside') {
            return inside;
        }
        const strictlyInside = x > s.x + HIT_PX && x < s.x + s.w - HIT_PX && y > s.y + HIT_PX && y < s.y + s.h - HIT_PX;
        return inside && !strictlyInside;
    }
    if (!s.hit) {
        return false;
    }
    const lines = s.text.split('\n');
    const w = Math.max(...lines.map((t) => t.length)) * s.size * 0.62;
    const left = s.align === 'left' ? s.x : s.align === 'right' ? s.x - w : s.x - w / 2;
    return x >= left - 4 && x <= left + w + 4 && Math.abs(y - s.y) <= s.size * lines.length;
});

// TradingView-like cursors: a hand over a drawing and its points, a closed hand while it is dragged,
// two-way arrows only on handles that move one way (position stop / target / width, h / v lines).
export const BODY_CURSOR = 'pointer';
export const DRAG_CURSOR = 'grabbing';

export const handleCursor = (type: IDrawingType, handle: number): string => {
    if (type === 'long' || type === 'short') {
        return handle === 1 || handle === 2 ? 'ns-resize' : handle === 3 ? 'ew-resize' : BODY_CURSOR;
    }
    if (type === 'hline') {
        return 'ns-resize';
    }
    return type === 'vline' ? 'ew-resize' : BODY_CURSOR;
};

export const hitHandle = (layout: ILayout, x: number, y: number): number | null => {
    for (let i = 0; i < layout.handles.length; i += 1) {
        if (Math.hypot(layout.handles[i].x - x, layout.handles[i].y - y) <= HANDLE_RADIUS + 4) {
            return i;
        }
    }
    return null;
};

// ---- editing -------------------------------------------------------------------------------------

// Drag of handle `i` to point p; each tool decides which coordinates that handle owns.
export const moveHandle = (d: IDrawing, i: number, p: IDrawingPoint): IDrawing => {
    const points = d.points.map((q) => ({...q}));
    if (d.type === 'long' || d.type === 'short') {
        if (i === 0) {
            points[0] = {...p};
            points[1].time = p.time;
            points[2].time = p.time;
            points[3].price = p.price;
        } else if (i === 1 || i === 2) {
            points[i].price = p.price;
        } else {
            points[3].time = p.time;
        }
    } else if ((d.type === 'rect' || d.type === 'gann') && i >= 2) {
        if (i === 2) {
            points[0].time = p.time;
            points[1].price = p.price;
        } else {
            points[1].time = p.time;
            points[0].price = p.price;
        }
    } else if (points[i]) {
        points[i] = {...p};
    }
    return {...d, points};
};

// Move the whole drawing by whole bars and a price difference.
export const moveBody = (d: IDrawing, m: ChartMapper, bars: number, dPrice: number): IDrawing => ({
    ...d,
    points: d.points.map((p) => {
        const l = m.logical(p.time);
        return {time: l === null ? p.time : m.timeAt(l + bars), price: p.price + dPrice};
    }),
});

// Long / short from one click: risk = 40 px, target = 2R, 30 bars wide.
export const positionPoints = (type: 'long' | 'short', p: IDrawingPoint, m: ChartMapper): IDrawingPoint[] | null => {
    const y = m.y(p.price);
    const l = m.logical(p.time);
    if (y === null || l === null) {
        return null;
    }
    const sign = type === 'long' ? 1 : -1;
    const stop = m.priceAtY(y + 40 * sign);
    const target = m.priceAtY(y - 80 * sign);
    if (stop === null || target === null) {
        return null;
    }
    return [{...p}, {time: p.time, price: stop}, {time: p.time, price: target}, {time: m.timeAt(l + 30), price: p.price}];
};
