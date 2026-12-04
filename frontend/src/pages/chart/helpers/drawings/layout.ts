import {IDrawing, IDrawingPoint, IHandle, ILayout, IPrimitiveShape} from './drawings';
import {ChartMapper} from './mapper';
import {DEFAULT_FIB_LEVELS, GANN_LEVELS, LEVEL_COLORS, withAlpha} from './tools';

export interface ILayoutLabels {
    target: string;      // "Hədəf"
    stop: string;        // "Stop"
    rr: string;          // "RR"
    text: string;        // placeholder of an empty text drawing
}

const GANN_COLORS = ['#787b86', '#ff9800', '#00bcd4', '#4caf50', '#00bcd4', '#ff9800', '#787b86'];
const POSITION_PROFIT = 'rgba(8, 153, 129, 0.24)';
const POSITION_LOSS = 'rgba(242, 54, 69, 0.24)';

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

const percent = (from: number, to: number): string => `${(((to - from) / from) * 100).toFixed(2)}%`;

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

    switch (d.type) {
        case 'trendline':
            if (P.length > 1) {
                seg(P[0], P[1]);
            }
            break;
        case 'ray':
            if (P.length > 1) {
                seg(P[0], extend(P[0], P[1], size));
            }
            break;
        case 'extended':
            if (P.length > 1) {
                seg(extend(P[1], P[0], size), extend(P[0], P[1], size));
            }
            break;
        case 'hline':
            seg({x: 0, y: P[0].y}, {x: W, y: P[0].y});
            break;
        case 'hray':
            seg(P[0], {x: Math.max(W, P[0].x) + size, y: P[0].y});
            break;
        case 'vline':
            seg({x: P[0].x, y: 0}, {x: P[0].x, y: H});
            break;
        case 'rect': {
            if (P.length < 2) {
                break;
            }
            const [a, b] = P;
            shapes.push({kind: 'rect', x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x),
                h: Math.abs(b.y - a.y), fill: d.style.fill ?? withAlpha(color, 0.18), stroke: color, width, line,
                hit: 'inside'});
            handles = [a, b, {x: a.x, y: b.y}, {x: b.x, y: a.y}];
            break;
        }
        case 'text':
            shapes.push({kind: 'text', x: P[0].x, y: P[0].y, text: d.text || labels.text, color: d.text ? color : withAlpha(color, 0.5),
                align: 'left', baseline: 'middle', size: 14, bold: true, hit: true});
            break;
        case 'fib': {
            if (P.length < 2) {
                break;
            }
            const [a, b] = d.points;
            const levels = [...(d.levels?.length ? d.levels : DEFAULT_FIB_LEVELS)].sort((u, v) => u - v);
            const x1 = Math.min(P[0].x, P[1].x);
            const x2 = Math.max(P[0].x, P[1].x);
            const rows = levels.map((level, i) => {
                const price = b.price + (a.price - b.price) * level;
                return {level, price, y: m.y(price), color: LEVEL_COLORS[i % LEVEL_COLORS.length]};
            }).filter((r) => r.y !== null) as {level: number; price: number; y: number; color: string}[];
            for (let i = 1; i < rows.length; i += 1) {
                const top = Math.min(rows[i - 1].y, rows[i].y);
                shapes.push({kind: 'rect', x: x1, y: top, w: x2 - x1, h: Math.abs(rows[i].y - rows[i - 1].y),
                    fill: withAlpha(rows[i].color, 0.08), stroke: null, width: 1, line: 'solid', hit: 'inside'});
            }
            for (const r of rows) {
                seg({x: x1, y: r.y}, {x: x2, y: r.y}, r.color, width, 'solid');
                shapes.push({kind: 'text', x: x1 - 6, y: r.y, text: `${r.level} (${m.format(r.price)})`, color: r.color,
                    align: 'right', baseline: 'middle', size: 11});
            }
            seg(P[0], P[1], withAlpha(color, 0.8), 1, 'dashed');
            break;
        }
        case 'gann': {
            if (P.length < 2) {
                break;
            }
            const [a, b] = P;
            // Levels run from the first point (0) to the second (1), like TradingView.
            const levels = d.levels?.length ? d.levels : GANN_LEVELS;
            const opts = d.options ?? {timeLevels: true, background: true, angles: true};
            const xs = levels.map((l) => a.x + (b.x - a.x) * l);
            const ys = levels.map((l) => a.y + (b.y - a.y) * l);
            const left = Math.min(a.x, b.x);
            const top = Math.min(a.y, b.y);
            const w = Math.abs(b.x - a.x);
            const h = Math.abs(b.y - a.y);
            const order = [...levels.keys()];
            if (opts.background) {
                const byY = [...order].sort((i, j) => ys[i] - ys[j]);
                for (let k = 1; k < byY.length; k += 1) {
                    const c = GANN_COLORS[k % GANN_COLORS.length];
                    shapes.push({kind: 'rect', x: left, y: ys[byY[k - 1]], w, h: ys[byY[k]] - ys[byY[k - 1]],
                        fill: withAlpha(c, 0.08), stroke: null, width: 1, line: 'solid'});
                }
            }
            // Level labels only where they do not run into the previous one (small boxes).
            let lastY = -Infinity;
            [...order].sort((i, j) => ys[i] - ys[j]).forEach((i) => {
                seg({x: a.x, y: ys[i]}, {x: b.x, y: ys[i]}, color, width, line);
                if (ys[i] - lastY >= 13) {
                    lastY = ys[i];
                    shapes.push({kind: 'text', x: left - 6, y: ys[i], text: String(levels[i]), color,
                        align: 'right', baseline: 'middle', size: 11});
                }
            });
            if (opts.timeLevels) {
                let lastX = -Infinity;
                [...order].sort((i, j) => xs[i] - xs[j]).forEach((i) => {
                    seg({x: xs[i], y: a.y}, {x: xs[i], y: b.y}, color, width, line);
                    if (xs[i] - lastX >= 30) {
                        lastX = xs[i];
                        shapes.push({kind: 'text', x: xs[i], y: top - 4, text: String(levels[i]), color,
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
            shapes.push({kind: 'rect', x: left, y: Math.min(entry.y, target.y), w, h: Math.abs(target.y - entry.y),
                fill: POSITION_PROFIT, stroke: null, width: 1, line: 'solid', hit: 'inside'});
            shapes.push({kind: 'rect', x: left, y: Math.min(entry.y, stop.y), w, h: Math.abs(stop.y - entry.y),
                fill: POSITION_LOSS, stroke: null, width: 1, line: 'solid', hit: 'inside'});
            seg({x: left, y: entry.y}, {x: left + w, y: entry.y}, '#9598a1', 1, 'solid');
            const risk = Math.abs(pe - ps);
            const rr = risk > 0 ? Math.abs(pt - pe) / risk : 0;
            const targetAbove = target.y < stop.y;
            shapes.push({kind: 'text', x: mid, y: target.y + (targetAbove ? -4 : 4),
                text: `${labels.target}: ${m.format(pt)} (${percent(pe, pt)})`, color: '#ffffff', align: 'center',
                baseline: targetAbove ? 'bottom' : 'top', size: 11, bg: '#089981'});
            shapes.push({kind: 'text', x: mid, y: stop.y + (targetAbove ? 4 : -4),
                text: `${labels.stop}: ${m.format(ps)} (${percent(pe, ps)})`, color: '#ffffff', align: 'center',
                baseline: targetAbove ? 'top' : 'bottom', size: 11, bg: '#f23645'});
            shapes.push({kind: 'text', x: mid, y: entry.y, text: `${labels.rr} ${rr.toFixed(2)} · ${m.format(pe)}`,
                color: '#ffffff', align: 'center', baseline: 'middle', size: 11, bg: 'rgba(80, 84, 96, 0.92)'});
            handles = [entry, stop, target, end];
            break;
        }
        case 'abc': {
            for (let i = 1; i < P.length; i += 1) {
                seg(P[i - 1], P[i]);
            }
            const names = ['', 'A', 'B', 'C'];
            d.points.forEach((p, i) => {
                if (i === 0) {
                    return;
                }
                const neighbours = [d.points[i - 1], d.points[i + 1]].filter(Boolean).map((n) => n.price);
                const peak = neighbours.every((n) => p.price >= n);
                shapes.push({kind: 'text', x: P[i].x, y: P[i].y + (peak ? -16 : 16), text: names[i], color: '#ffffff',
                    align: 'center', baseline: 'middle', size: 11, bold: true, bg: color, circle: true});
            });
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

export const hitShapes = (layout: ILayout, x: number, y: number): boolean => layout.shapes.some((s) => {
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
    const w = s.text.length * s.size * 0.62;
    const left = s.align === 'left' ? s.x : s.align === 'right' ? s.x - w : s.x - w / 2;
    return x >= left - 4 && x <= left + w + 4 && Math.abs(y - s.y) <= s.size;
});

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
