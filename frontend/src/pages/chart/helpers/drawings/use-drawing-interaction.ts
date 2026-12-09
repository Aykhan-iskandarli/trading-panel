import {RefObject, useCallback, useEffect, useRef, useState} from 'react';
import {IChartApi} from 'lightweight-charts';
import {Logical} from 'lightweight-charts';
import {ICursorMode, IDrawing, IDrawingDefaults, IDrawingPoint, IDrawingTool, IDrawingType} from './drawings';
import {DrawingsPrimitive} from './drawings-primitive';
import {ChartMapper} from './mapper';
import {DRAG_CURSOR, handleCursor, moveBody, moveHandle, positionPoints} from './layout';
import {createDrawing, FREEHAND_MAX_POINTS, FREEHAND_TOOLS, POINTS_NEEDED, WRITE_FIRST} from './tools';

// TradingView's dot cursor: a small round dot instead of the crosshair lines.
const DOT_CURSOR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10'%3E%3Ccircle cx='5' cy='5' r='2.5' fill='%23dbdbdb' stroke='%23000' stroke-width='1'/%3E%3C/svg%3E\") 5 5, crosshair";
export const cursorFor = (mode: ICursorMode): string => (mode === 'dot' ? DOT_CURSOR : mode === 'arrow' ? 'default' : 'crosshair');

// Keep every n-th point so a long freehand path stays under the limit (first and last kept).
const thin = (points: IDrawingPoint[]): IDrawingPoint[] => {
    if (points.length <= FREEHAND_MAX_POINTS) {
        return points;
    }
    const step = (points.length - 1) / (FREEHAND_MAX_POINTS - 1);
    return Array.from({length: FREEHAND_MAX_POINTS}, (_, i) => points[Math.round(i * step)]);
};

// Lines that Shift keeps level while drawing or moving an end, as on TradingView.
const LEVEL_TOOLS = new Set<string>(['trendline', 'ray', 'infoline', 'extended', 'trendangle', 'arrow']);

// Keyboard shortcuts go to the chart the user touched last (there may be two).
let focusedPanel: string | null = null;

interface IDraft {
    type: IDrawingType;
    mode: 'draw' | 'measure' | 'zoom' | 'free';
    points: IDrawingPoint[];
    cursor: IDrawingPoint | null;
    downX: number;
    downY: number;
}

interface IDrag {
    origin: IDrawing;
    current: IDrawing;
    handle: number | null;
    startLogical: number;
    startPrice: number;
    moved: boolean;
}

interface IOptions {
    panelId: string;
    instrument: string;
    containerRef: RefObject<HTMLDivElement>;
    chartRef: RefObject<IChartApi | null>;
    primitiveRef: RefObject<DrawingsPrimitive | null>;
    mapperRef: RefObject<ChartMapper | null>;
    tool: IDrawingTool;
    magnet: boolean;
    hideAll: boolean;
    cursorMode: ICursorMode;
    lockAll: boolean;          // TradingView's 'Lock all drawings': nothing moves or gets deleted
    stayInDrawing: boolean;    // TradingView's 'Stay in drawing mode': the tool stays after a drawing
    defaults: IDrawingDefaults;
    drawings: IDrawing[];
    upsert: (drawing: IDrawing) => void;
    remove: (id: string) => void;
    undo: () => void;
    onToolDone: () => void;
    onOpenSettings: (id: string) => void;   // double-click on a drawing
}

const isTyping = (target: EventTarget | null): boolean => {
    const el = target as HTMLElement | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
};

/**
 * Mouse / touch / keyboard handling of the drawings on one chart:
 * - a tool is active: clicks place its points (2-point tools also take press-drag-release);
 * - cursor: click selects, drag moves the drawing or one of its handles (the chart does not pan);
 * - Delete removes, Esc cancels / deselects, Ctrl+Z undoes.
 */
export const useDrawingInteraction = (o: IOptions) => {
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const draftRef = useRef<IDraft | null>(null);
    const dragRef = useRef<IDrag | null>(null);
    const measureRef = useRef<IDrawing | null>(null);   // the ruler's last result, shown until the next click
    const ownGestureRef = useRef(false);
    const optsRef = useRef(o);
    optsRef.current = o;
    const selectedRef = useRef(selectedId);
    selectedRef.current = selectedId;

    const repaint = useCallback(() => {
        const {primitiveRef, drawings, hideAll, instrument, defaults} = optsRef.current;
        const primitive = primitiveRef.current;
        if (!primitive) {
            return;
        }
        const drag = dragRef.current;
        const list = drag ? drawings.map((d) => (d.id === drag.current.id ? drag.current : d)) : drawings;
        const draft = draftRef.current;
        let preview: IDrawing | null = measureRef.current;
        if (draft) {
            const points = draft.cursor && draft.mode !== 'free' ? [...draft.points, draft.cursor] : draft.points;
            if (points.length >= 2) {
                preview = {...createDrawing(draft.type, instrument, points, defaults), id: 'preview'};
                if (draft.mode === 'zoom') {
                    preview.style = {color: '#2962ff', width: 1, line: 'dashed', fill: 'rgba(41, 98, 255, 0.12)'};
                }
            }
        }
        primitive.set(list, preview, selectedRef.current, hideAll);
    }, []);

    useEffect(() => {
        repaint();
    }, [o.drawings, o.hideAll, selectedId, repaint]);

    // A new tool (or another instrument) drops the half-placed drawing and the selection.
    useEffect(() => {
        draftRef.current = null;
        measureRef.current = null;
        if (o.tool !== 'cursor') {
            setSelectedId(null);
        }
        repaint();
    }, [o.tool, o.instrument, repaint]);

    // Selection of a drawing that is gone (undo, removed on the other chart) is dropped.
    useEffect(() => {
        if (selectedId && !o.drawings.some((d) => d.id === selectedId)) {
            setSelectedId(null);
        }
    }, [o.drawings, selectedId]);

    const finish = useCallback((draft: IDraft) => {
        const {instrument, defaults, mapperRef, upsert, onToolDone, stayInDrawing, chartRef} = optsRef.current;
        const mapper = mapperRef.current;
        let points = draft.points;
        if (draft.mode === 'measure') {
            // The ruler's result stays until the next click; nothing is saved.
            draftRef.current = null;
            measureRef.current = {...createDrawing('datepricerange', instrument, points, defaults), id: 'measure'};
            return;
        }
        if (draft.mode === 'zoom') {
            draftRef.current = null;
            const a = mapper?.logical(points[0].time);
            const b = mapper?.logical(points[1].time);
            if (a !== null && a !== undefined && b !== null && b !== undefined && Math.abs(b - a) >= 1) {
                chartRef.current?.timeScale().setVisibleLogicalRange({from: Math.min(a, b) as Logical, to: Math.max(a, b) as Logical});
            }
            onToolDone();
            return;
        }
        if (draft.mode === 'free') {
            points = thin(points);
            if (points.length < 2) {
                draftRef.current = null;
                return;
            }
        }
        if ((draft.type === 'long' || draft.type === 'short') && mapper) {
            points = positionPoints(draft.type, points[0], mapper) ?? [];
        }
        draftRef.current = null;
        if (!points.length) {
            return;
        }
        const drawing = createDrawing(draft.type, instrument, points, defaults);
        upsert(drawing);
        setSelectedId(drawing.id);
        // Text tools: TradingView opens the settings on the Text tab at once, to type it.
        if (WRITE_FIRST.includes(drawing.type)) {
            window.setTimeout(() => optsRef.current.onOpenSettings(drawing.id), 60);
        }
        if (!stayInDrawing) {
            onToolDone();
        }
    }, []);

    useEffect(() => {
        const el = o.containerRef.current;
        if (!el) {
            return undefined;
        }

        const local = (e: PointerEvent | MouseEvent) => {
            const rect = el.getBoundingClientRect();
            return {x: e.clientX - rect.left, y: e.clientY - rect.top};
        };
        const inPane = (x: number, y: number) => {
            const size = optsRef.current.mapperRef.current?.paneSize();
            return !!size && x >= 0 && y >= 0 && x <= size.width && y <= size.height;
        };
        const setChartInput = (on: boolean) => {
            optsRef.current.chartRef.current?.applyOptions({handleScroll: on, handleScale: on});
        };
        // While dragging, the pointer is captured here and the chart sees no moves: its element
        // keeps whatever cursor it had, so the drag cursor goes on both. null = give it back.
        const setDragCursor = (cursor: string | null) => {
            const chartEl = optsRef.current.chartRef.current?.chartElement();
            for (const node of [el, chartEl]) {
                if (!node) {
                    continue;
                }
                if (cursor) {
                    node.style.setProperty('cursor', cursor);
                } else {
                    node.style.removeProperty('cursor');
                }
            }
        };

        // Shift held: a trend-type line keeps the first point's price (a perfectly level line).
        const level = (point: IDrawingPoint | null, anchor: IDrawingPoint | undefined, type: string, shift: boolean) => (
            point && anchor && shift && LEVEL_TOOLS.has(type) ? {...point, price: anchor.price} : point
        );

        const onPointerDown = (e: PointerEvent) => {
            ownGestureRef.current = false;
            const {x, y} = local(e);
            if (e.button !== 0 || !inPane(x, y)) {
                return;
            }
            focusedPanel = optsRef.current.panelId;
            const {tool, magnet, mapperRef, primitiveRef, drawings, lockAll, remove, onToolDone} = optsRef.current;
            const mapper = mapperRef.current;
            if (!mapper) {
                return;
            }
            // A ruler result on screen: this click only clears it (TradingView).
            if (measureRef.current) {
                measureRef.current = null;
                ownGestureRef.current = true;
                e.stopPropagation();
                e.preventDefault();
                if (tool === 'measure') {
                    onToolDone();
                }
                repaint();
                return;
            }
            if (tool === 'eraser') {
                const hit = primitiveRef.current?.findAt(x, y) ?? null;
                const target = hit ? drawings.find((d) => d.id === hit.id) : undefined;
                if (target && !target.locked && !lockAll) {
                    ownGestureRef.current = true;
                    e.stopPropagation();
                    e.preventDefault();
                    remove(target.id);
                }
                return;
            }
            // Shift + click with the cursor starts the ruler, as on TradingView.
            const measuring = tool === 'measure' || (tool === 'cursor' && e.shiftKey && !primitiveRef.current?.findAt(x, y));
            if (tool !== 'cursor' || measuring) {
                const type: IDrawingType = measuring ? 'datepricerange' : tool === 'zoom' ? 'rect' : tool as IDrawingType;
                const mode: IDraft['mode'] = measuring ? 'measure' : tool === 'zoom' ? 'zoom'
                    : FREEHAND_TOOLS.includes(type) ? 'free' : 'draw';
                const point = mode === 'free' ? mapper.freePointAt(x, y)
                    : level(mapper.pointAt(x, y, magnet && mode === 'draw'), draftRef.current?.points[0], type, e.shiftKey);
                if (!point) {
                    return;
                }
                ownGestureRef.current = true;
                e.stopPropagation();
                e.preventDefault();
                if (mode === 'free') {
                    draftRef.current = {type, mode, points: [point], cursor: point, downX: x, downY: y};
                    setChartInput(false);
                    el.setPointerCapture(e.pointerId);
                    return;
                }
                const draft = draftRef.current ?? {type, mode, points: [], cursor: null, downX: x, downY: y};
                draft.points = [...draft.points, point];
                draft.cursor = point;
                draft.downX = x;
                draft.downY = y;
                draftRef.current = draft;
                if (draft.points.length >= POINTS_NEEDED[type]) {
                    finish(draft);
                } else {
                    setChartInput(false);
                    el.setPointerCapture(e.pointerId);
                }
                repaint();
                return;
            }
            const hit = primitiveRef.current?.findAt(x, y) ?? null;
            if (!hit) {
                if (selectedRef.current) {
                    setSelectedId(null);
                }
                return;
            }
            ownGestureRef.current = true;
            e.stopPropagation();
            e.preventDefault();
            setSelectedId(hit.id);
            const drawing = drawings.find((d) => d.id === hit.id);
            const startLogical = mapper.logicalAtX(x);
            const startPrice = mapper.priceAtY(y);
            if (!drawing || drawing.locked || lockAll || startLogical === null || startPrice === null) {
                return;
            }
            dragRef.current = {origin: drawing, current: drawing, handle: hit.handle, startLogical, startPrice, moved: false};
            setChartInput(false);
            primitiveRef.current?.setHoverable(false);
            setDragCursor(hit.handle !== null ? handleCursor(drawing.type, hit.handle) : DRAG_CURSOR);
            el.setPointerCapture(e.pointerId);
        };

        const onPointerMove = (e: PointerEvent) => {
            const {x, y} = local(e);
            const {mapperRef, magnet, tool, primitiveRef} = optsRef.current;
            const mapper = mapperRef.current;
            if (!mapper) {
                return;
            }
            const drag = dragRef.current;
            if (drag) {
                if (drag.handle !== null) {
                    const two = drag.origin.points.length === 2 && (drag.handle === 0 || drag.handle === 1);
                    // A position's stop / target / width move freely: the magnet would make them jump.
                    const position = (drag.origin.type === 'long' || drag.origin.type === 'short') && drag.handle > 0;
                    const p = level(mapper.pointAt(x, y, magnet && !position), two ? drag.origin.points[1 - (drag.handle as number)] : undefined,
                        drag.origin.type, e.shiftKey);
                    if (p) {
                        drag.current = moveHandle(drag.origin, drag.handle, p);
                    }
                } else {
                    const l = mapper.logicalAtX(x);
                    const price = mapper.priceAtY(y);
                    if (l !== null && price !== null) {
                        drag.current = moveBody(drag.origin, mapper, Math.round(l - drag.startLogical), price - drag.startPrice);
                    }
                }
                drag.moved = true;
                repaint();
                return;
            }
            const draft = draftRef.current;
            if (draft) {
                if (draft.mode === 'free') {
                    const p = mapper.freePointAt(x, y);
                    const lastX = mapper.x(draft.points[draft.points.length - 1].time);
                    const lastY = mapper.y(draft.points[draft.points.length - 1].price);
                    if (p && (lastX === null || lastY === null || Math.hypot(x - lastX, y - lastY) >= 3)) {
                        draft.points = [...draft.points, p];
                    }
                } else {
                    draft.cursor = level(mapper.pointAt(x, y, magnet && draft.mode === 'draw'), draft.points[0], draft.type, e.shiftKey);
                }
                repaint();
                return;
            }
            // Hover cursors come from the primitive's hitTest (the chart applies them); here only
            // the drawing tools' crosshair and the cursor kind (cross / dot / arrow).
            primitiveRef.current?.setHoverable(tool === 'cursor' || tool === 'eraser');
            const want = tool === 'cursor' ? cursorFor(optsRef.current.cursorMode) : 'crosshair';
            if (el.style.cursor !== want) {
                el.style.cursor = want;
            }
        };

        const onPointerUp = (e: PointerEvent) => {
            const drag = dragRef.current;
            if (drag) {
                dragRef.current = null;
                setChartInput(true);
                optsRef.current.primitiveRef.current?.setHoverable(true);
                setDragCursor(null);
                if (el.hasPointerCapture(e.pointerId)) {
                    el.releasePointerCapture(e.pointerId);
                }
                if (drag.moved) {
                    optsRef.current.upsert(drag.current);
                }
                repaint();
                return;
            }
            const draft = draftRef.current;
            if (draft) {
                setChartInput(true);
                if (el.hasPointerCapture(e.pointerId)) {
                    el.releasePointerCapture(e.pointerId);
                }
                if (draft.mode === 'free') {
                    finish(draft);
                    repaint();
                    return;
                }
                // press - drag - release places the second point where the pointer was let go
                const {x, y} = local(e);
                if (POINTS_NEEDED[draft.type] === 2 && draft.points.length === 1
                    && Math.hypot(x - draft.downX, y - draft.downY) > 8 && draft.cursor) {
                    draft.points = [...draft.points, draft.cursor];
                    finish(draft);
                    repaint();
                }
            }
        };

        // The chart listens to mouse / touch events too: keep the gesture away from it.
        const swallow = (e: Event) => {
            if (ownGestureRef.current || dragRef.current) {
                e.stopPropagation();
            }
        };

        // Double-click on a drawing opens its Settings, like TradingView.
        const onDoubleClick = (e: MouseEvent) => {
            const {x, y} = local(e);
            if (optsRef.current.tool !== 'cursor' || !inPane(x, y)) {
                return;
            }
            const hit = optsRef.current.primitiveRef.current?.findAt(x, y);
            if (hit) {
                e.stopPropagation();
                e.preventDefault();
                setSelectedId(hit.id);
                optsRef.current.onOpenSettings(hit.id);
            }
        };

        el.addEventListener('pointerdown', onPointerDown, true);
        el.addEventListener('dblclick', onDoubleClick, true);
        el.addEventListener('pointermove', onPointerMove);
        el.addEventListener('pointerup', onPointerUp);
        el.addEventListener('pointercancel', onPointerUp);
        el.addEventListener('mousedown', swallow, true);
        el.addEventListener('touchstart', swallow, true);
        return () => {
            el.removeEventListener('pointerdown', onPointerDown, true);
            el.removeEventListener('dblclick', onDoubleClick, true);
            el.removeEventListener('pointermove', onPointerMove);
            el.removeEventListener('pointerup', onPointerUp);
            el.removeEventListener('pointercancel', onPointerUp);
            el.removeEventListener('mousedown', swallow, true);
            el.removeEventListener('touchstart', swallow, true);
        };
    }, [o.containerRef, finish, repaint]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (focusedPanel !== optsRef.current.panelId || isTyping(e.target)) {
                return;
            }
            const {drawings, remove, undo, onToolDone, tool} = optsRef.current;
            if (e.key === 'Escape') {
                // Something to cancel here: the page's own Esc (leave replay) waits for the next press.
                if (draftRef.current || measureRef.current || tool !== 'cursor' || selectedRef.current) {
                    e.preventDefault();
                }
                if (draftRef.current || measureRef.current) {
                    draftRef.current = null;
                    measureRef.current = null;
                    repaint();
                }
                if (tool !== 'cursor') {
                    onToolDone();
                }
                setSelectedId(null);
            } else if ((e.key === 'Delete' || e.key === 'Backspace'
                || ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'x')) && selectedRef.current) {
                const d = drawings.find((x) => x.id === selectedRef.current);
                if (d && !d.locked && !optsRef.current.lockAll) {
                    e.preventDefault();
                    remove(d.id);
                    setSelectedId(null);
                }
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                undo();
            }
        };
        // Capture: runs before the page's own keys (Esc there leaves replay unless this one used it).
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [repaint]);

    const selected = o.drawings.find((d) => d.id === selectedId) ?? null;
    return {selected, select: setSelectedId};
};
