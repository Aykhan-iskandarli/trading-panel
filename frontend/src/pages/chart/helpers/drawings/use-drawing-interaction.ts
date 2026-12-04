import {RefObject, useCallback, useEffect, useRef, useState} from 'react';
import {IChartApi} from 'lightweight-charts';
import {IDrawing, IDrawingDefaults, IDrawingPoint, IDrawingTool, IDrawingType} from './drawings';
import {DrawingsPrimitive} from './drawings-primitive';
import {ChartMapper} from './mapper';
import {moveBody, moveHandle, positionPoints} from './layout';
import {createDrawing, POINTS_NEEDED} from './tools';

// Keyboard shortcuts go to the chart the user touched last (there may be two).
let focusedPanel: string | null = null;

interface IDraft {
    type: IDrawingType;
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
    defaults: IDrawingDefaults;
    drawings: IDrawing[];
    upsert: (drawing: IDrawing) => void;
    remove: (id: string) => void;
    undo: () => void;
    onToolDone: () => void;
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
        let preview: IDrawing | null = null;
        if (draft) {
            const points = draft.cursor ? [...draft.points, draft.cursor] : draft.points;
            if (points.length >= 2) {
                preview = {...createDrawing(draft.type, instrument, points, defaults), id: 'preview'};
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
        const {instrument, defaults, mapperRef, upsert, onToolDone} = optsRef.current;
        const mapper = mapperRef.current;
        let points = draft.points;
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
        onToolDone();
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

        const onPointerDown = (e: PointerEvent) => {
            ownGestureRef.current = false;
            const {x, y} = local(e);
            if (e.button !== 0 || !inPane(x, y)) {
                return;
            }
            focusedPanel = optsRef.current.panelId;
            const {tool, magnet, mapperRef, primitiveRef, drawings} = optsRef.current;
            const mapper = mapperRef.current;
            if (!mapper) {
                return;
            }
            if (tool !== 'cursor') {
                const point = mapper.pointAt(x, y, magnet);
                if (!point) {
                    return;
                }
                ownGestureRef.current = true;
                e.stopPropagation();
                e.preventDefault();
                const draft = draftRef.current ?? {type: tool, points: [], cursor: null, downX: x, downY: y};
                draft.points = [...draft.points, point];
                draft.cursor = point;
                draft.downX = x;
                draft.downY = y;
                draftRef.current = draft;
                if (draft.points.length >= POINTS_NEEDED[tool]) {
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
            if (!drawing || drawing.locked || startLogical === null || startPrice === null) {
                return;
            }
            dragRef.current = {origin: drawing, current: drawing, handle: hit.handle, startLogical, startPrice, moved: false};
            setChartInput(false);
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
                    const p = mapper.pointAt(x, y, magnet);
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
                draft.cursor = mapper.pointAt(x, y, magnet);
                repaint();
                return;
            }
            if (tool !== 'cursor') {
                el.style.cursor = 'crosshair';
                return;
            }
            const hit = inPane(x, y) ? primitiveRef.current?.findAt(x, y) ?? null : null;
            el.style.cursor = hit ? (hit.handle !== null ? 'grab' : 'pointer') : '';
        };

        const onPointerUp = (e: PointerEvent) => {
            const drag = dragRef.current;
            if (drag) {
                dragRef.current = null;
                setChartInput(true);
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

        el.addEventListener('pointerdown', onPointerDown, true);
        el.addEventListener('pointermove', onPointerMove);
        el.addEventListener('pointerup', onPointerUp);
        el.addEventListener('pointercancel', onPointerUp);
        el.addEventListener('mousedown', swallow, true);
        el.addEventListener('touchstart', swallow, true);
        return () => {
            el.removeEventListener('pointerdown', onPointerDown, true);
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
                if (draftRef.current) {
                    draftRef.current = null;
                    repaint();
                }
                if (tool !== 'cursor') {
                    onToolDone();
                }
                setSelectedId(null);
            } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedRef.current) {
                const d = drawings.find((x) => x.id === selectedRef.current);
                if (d && !d.locked) {
                    e.preventDefault();
                    remove(d.id);
                    setSelectedId(null);
                }
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                undo();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [repaint]);

    const selected = o.drawings.find((d) => d.id === selectedId) ?? null;
    return {selected, select: setSelectedId};
};
