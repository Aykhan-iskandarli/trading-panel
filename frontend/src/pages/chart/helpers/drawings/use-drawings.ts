import {useCallback, useEffect, useRef} from 'react';
import {useQueryClient} from 'react-query';
import {drawingsKey, useGetDrawings} from '../../actions/drawings.query';
import {putDrawing, removeDrawing} from '../../actions/drawings.service';
import {IDrawing} from './drawings';
import {saveToolTemplate} from './tools';

// Everything that makes up a drawing's look; places and text are not part of it.
const lookOf = ({style, levels, levelStyles, options}: IDrawing): string => JSON.stringify([style, levels, levelStyles, options]);

const UNDO_DEPTH = 50;
const EMPTY: IDrawing[] = [];

/**
 * The drawings of one instrument. The react-query cache holds them; every change is written to
 * the API right away (only the drawings whose object changed). Undo restores the previous list.
 */
export const useDrawings = (instrument: string) => {
    const queryClient = useQueryClient();
    const {data} = useGetDrawings(instrument);
    const undoRef = useRef<IDrawing[][]>([]);

    useEffect(() => {
        undoRef.current = [];
    }, [instrument]);

    const current = useCallback(
        () => queryClient.getQueryData<IDrawing[]>(drawingsKey(instrument)) ?? [],
        [instrument, queryClient],
    );

    const apply = useCallback(
        (next: IDrawing[], record = true) => {
            const prev = current();
            if (record) {
                undoRef.current = [...undoRef.current, prev].slice(-UNDO_DEPTH);
            }
            queryClient.setQueryData(drawingsKey(instrument), next);
            const before = new Map(prev.map((d) => [d.id, d]));
            for (const d of next) {
                if (before.get(d.id) !== d) {
                    putDrawing(d).catch(() => undefined);
                }
                before.delete(d.id);
            }
            for (const id of before.keys()) {
                removeDrawing(id).catch(() => undefined);
            }
        },
        [instrument, queryClient, current],
    );

    const upsert = useCallback(
        (drawing: IDrawing) => {
            const list = current();
            const before = list.find((d) => d.id === drawing.id);
            const exists = before !== undefined;
            // TradingView: a tool's last look (color, width, levels...) becomes the look of its next drawing.
            if (before && lookOf(before) !== lookOf(drawing)) {
                saveToolTemplate(drawing);
            }
            apply(exists ? list.map((d) => (d.id === drawing.id ? drawing : d)) : [...list, drawing]);
        },
        [apply, current],
    );

    const remove = useCallback(
        (id: string) => {
            apply(current().filter((d) => d.id !== id));
        },
        [apply, current],
    );

    const clear = useCallback(
        () => {
            if (current().length) {
                apply([]);
            }
        },
        [apply, current],
    );

    // Settings window: show a change on the chart only (no save, no undo step) ...
    const preview = useCallback(
        (drawing: IDrawing) => {
            queryClient.setQueryData(drawingsKey(instrument), current().map((d) => (d.id === drawing.id ? drawing : d)));
        },
        [instrument, queryClient, current],
    );

    // ... and OK saves it as one undo step back to how it was when the window opened.
    const commitEdit = useCallback(
        (original: IDrawing, drawing: IDrawing) => {
            const list = current();
            undoRef.current = [...undoRef.current, list.map((d) => (d.id === drawing.id ? original : d))].slice(-UNDO_DEPTH);
            queryClient.setQueryData(drawingsKey(instrument), list.map((d) => (d.id === drawing.id ? drawing : d)));
            putDrawing(drawing).catch(() => undefined);
        },
        [instrument, queryClient, current],
    );

    const undo = useCallback(
        () => {
            const previous = undoRef.current.pop();
            if (previous) {
                apply(previous, false);
            }
        },
        [apply],
    );

    return {drawings: data ?? EMPTY, upsert, remove, clear, undo, preview, commitEdit};
};
