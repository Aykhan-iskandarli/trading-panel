import {
    CSSProperties,
    KeyboardEvent,
    PointerEvent as ReactPointerEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import {PaperOrderModel, PaperPositionModel} from '../../models/paper-account.model';
import {fmtMoney, fmtQty, pendingType, qtyStep} from '../../helpers/paper';
import QtyInputComponent from '../qty-input/qty-input.component';
import {LABEL_BG, usePaperOverlayStyles} from './paper-overlay.style';
import {IDrag, IDragKind, IPaperDraft, IPaperOverlay} from './paper-overlay';

const BUY = '#2962ff';
const SELL = '#f23645';
const TP = '#089981';
const SL = '#f23645';
const TP_ZONE = 'rgba(8, 153, 129, 0.13)';
const SL_ZONE = 'rgba(242, 54, 69, 0.13)';
const LABEL_RIGHT = 56;    // px left of the price scale

interface IItem {
    id: string;
    order: PaperOrderModel | null;
    position: PaperPositionModel | null;
    side: 'buy' | 'sell';
    qty: number;
    entry: number;
    tp: number | null;
    sl: number | null;
    time: number;
    draft: boolean;
}

const DRAFT_ID = 'draft';

interface ILevels {
    entry: number;
    tp: number | null;
    sl: number | null;
}

const toItems = (orders: PaperOrderModel[], positions: PaperPositionModel[], draft: IPaperDraft | null | undefined): IItem[] => [
    ...positions.map((p) => ({
        id: p.id, order: null, position: p, side: p.side, qty: p.qty, entry: p.entry, tp: p.tp, sl: p.sl, time: p.time, draft: false,
    })),
    ...orders.filter((o) => o.price !== null).map((o) => ({
        id: o.id, order: o, position: null, side: o.side, qty: o.qty, entry: o.price as number, tp: o.tp, sl: o.sl, time: o.time,
        draft: false,
    })),
    ...(draft ? [{...draft, id: DRAFT_ID, order: null, position: null, draft: true}] : []),
];

// TradingView's order / position lines: drag the order or its TP / SL, × cancels / closes / removes,
// the qty is edited in place, and the long / short zones show the risk and the target.
function PaperOverlayComponent({paper, geometry, onQty, draft, onDraftChange, onDraftSend, onDraftCancel}: IPaperOverlay) {

    const translate = useLocalization();
    const classes = usePaperOverlayStyles();
    const rootRef = useRef<HTMLDivElement>(null);
    const [drag, setDragState] = useState<IDrag | null>(null);
    // Pointer events can come faster than renders: the handlers read the drag from here.
    const dragRef = useRef<IDrag | null>(null);
    const setDrag = useCallback((d: IDrag | null) => {
        dragRef.current = d;
        setDragState(d);
    }, []);
    // Values sent to the server and not answered yet: shown instead of the stale ones.
    const [pending, setPending] = useState<Record<string, ILevels>>({});
    const [qtyEdit, setQtyEditState] = useState<{id: string; value: string} | null>(null);
    // Enter / ✓ and the blur that follows must not save twice: the live value is kept here too.
    const qtyEditRef = useRef<{id: string; value: string} | null>(null);
    const setQtyEdit = useCallback((v: {id: string; value: string} | null) => {
        qtyEditRef.current = v;
        setQtyEditState(v);
    }, []);
    const [, setFrame] = useState('');
    const items = toItems(paper.orders, paper.positions, draft);
    const itemsRef = useRef(items);
    itemsRef.current = items;
    const geoRef = useRef(geometry);
    geoRef.current = geometry;

    // Pan / zoom / autoscale move the prices on screen without React knowing: follow them each frame.
    useEffect(() => {
        let raf = 0;
        let last = '';
        const loop = () => {
            const g = geoRef.current;
            const parts = [g.plotWidth()];
            for (const it of itemsRef.current) {
                parts.push(g.y(it.entry) ?? -1, g.y(it.tp ?? it.entry) ?? -1, g.y(it.sl ?? it.entry) ?? -1, g.x(it.time) ?? -1);
            }
            const sig = parts.map((v) => Math.round(v)).join(',');
            if (sig !== last) {
                last = sig;
                setFrame(sig);
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, []);

    const levelsOf = (it: IItem, current: IDrag | null = drag): ILevels => {
        const base = pending[it.id] ?? {entry: it.entry, tp: it.tp, sl: it.sl};
        const drag = current;
        if (!drag || drag.id !== it.id) {
            return base;
        }
        if (drag.kind === 'entry') {
            const delta = drag.price - base.entry;   // the brackets travel with the order
            const r = geoRef.current.round;
            return {entry: drag.price, tp: base.tp === null ? null : r(base.tp + delta), sl: base.sl === null ? null : r(base.sl + delta)};
        }
        return {...base, [drag.kind]: drag.price};
    };

    const send = useCallback(async (it: IItem, next: ILevels, type?: 'limit' | 'stop', qty?: number) => {
        if (it.draft) {
            // not on the server yet: only the chart's copy changes
            if (draft) {
                onDraftChange?.({...draft, entry: next.entry, tp: next.tp, sl: next.sl, qty: qty ?? draft.qty});
            }
            return;
        }
        setPending((p) => ({...p, [it.id]: next}));
        try {
            if (it.order) {
                await paper.onOrderEdit(it.order, {price: next.entry, tp: next.tp, sl: next.sl, type, qty});
            } else if (it.position) {
                await paper.onPositionEdit(it.position, {tp: next.tp, sl: next.sl});
            }
        } finally {
            setPending((p) => {
                const rest = {...p};
                delete rest[it.id];
                return rest;
            });
        }
    }, [paper, draft, onDraftChange]);

    // A missing TP / SL clicked (not dragged): 1 x the default distance for the SL, 2 x for the TP.
    const defaults = useCallback((it: IItem, base: ILevels): ILevels => {
        const g = geoRef.current;
        const d = g.distance();
        const s = it.side === 'buy' ? 1 : -1;
        const market = it.position ? g.market() ?? base.entry : base.entry;
        const lo = s > 0 ? Math.min(base.entry, market) : Math.max(base.entry, market);
        const hi = s > 0 ? Math.max(base.entry, market) : Math.min(base.entry, market);
        return {
            entry: base.entry,
            tp: base.tp ?? g.round(hi + 2 * d * s),
            sl: base.sl ?? g.round(lo - d * s),
        };
    }, []);

    const priceAt = (clientY: number) => {
        const top = rootRef.current?.getBoundingClientRect().top ?? 0;
        const p = geoRef.current.price(clientY - top);
        return p === null ? null : geoRef.current.round(p);
    };

    // Released: a moved line is sent; a missing TP / SL that was only clicked gets its default.
    const finishRef = useRef<(id: string, d: IDrag) => void>(() => undefined);
    finishRef.current = (id: string, d: IDrag) => {
        const it = itemsRef.current.find((x) => x.id === id);
        if (!it) {
            return;
        }
        const base = pending[it.id] ?? {entry: it.entry, tp: it.tp, sl: it.sl};
        if (!d.moved) {
            if (d.kind !== 'entry' && base[d.kind] === null) {
                send(it, {...base, [d.kind]: defaults(it, base)[d.kind]});
            }
            return;
        }
        const next = levelsOf(it, d);
        const market = geoRef.current.market();
        const type = d.kind === 'entry' && it.order && !it.draft && market !== null ? pendingType(it.side, next.entry, market) : undefined;
        send(it, next, type);
    };

    // The pressed element may disappear while dragging (the TP / SL button becomes a line), so the
    // move / release are followed on the window.
    const dragProps = (it: IItem, kind: IDragKind, from: number) => ({
        onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
            if (e.button !== 0 || paper.disabled || (kind === 'entry' && !it.order && !it.draft)) {
                return;
            }
            e.stopPropagation();
            e.preventDefault();
            setDrag({id: it.id, kind, price: from, moved: false});
            const move = (ev: PointerEvent) => {
                const p = priceAt(ev.clientY);
                const d = dragRef.current;
                if (p !== null && d) {
                    setDrag({...d, price: p, moved: d.moved || p !== d.price});
                }
            };
            const end = (commit: boolean) => () => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
                window.removeEventListener('pointercancel', cancel);
                const d = dragRef.current;
                setDrag(null);
                if (commit && d) {
                    finishRef.current(it.id, d);
                }
            };
            const up = end(true);
            const cancel = end(false);
            window.addEventListener('pointermove', move);
            window.addEventListener('pointerup', up);
            window.addEventListener('pointercancel', cancel);
        },
    });

    // The size typed on an order's label: Enter, ✓ or leaving the field saves it; Esc drops it.
    const commitQty = useCallback((it: IItem, picked?: string) => {
        const current = qtyEditRef.current;
        const edit = current && picked !== undefined ? {...current, value: picked} : current;
        setQtyEdit(null);
        if (!edit || edit.id !== it.id) {
            return;
        }
        const qty = Number(Number(edit.value.replace(',', '.')).toFixed(2));
        if ((it.order || it.draft) && Number.isFinite(qty) && qty > 0 && qty !== it.qty) {
            const base = pending[it.id] ?? {entry: it.entry, tp: it.tp, sl: it.sl};
            send(it, base, undefined, qty);
            const instrument = it.order?.instrument ?? draft?.instrument;
            if (instrument) {
                onQty?.(instrument, qty);
            }
        }
    }, [setQtyEdit, pending, send, onQty, draft]);
    const handleQtyKey = useCallback((it: IItem, e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            setQtyEdit(null);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            commitQty(it);
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const step = qtyStep(paper.lotSize);
            const now = Number(e.currentTarget.value.replace(',', '.')) || 0;
            const next = Math.max(step, now + (e.key === 'ArrowUp' ? step : -step));
            setQtyEdit({id: it.id, value: String(Number(next.toFixed(2)))});
        }
    }, [commitQty, setQtyEdit, paper.lotSize]);

    const g = geometry;
    const plot = g.plotWidth();
    const labelX = Math.max(120, plot - LABEL_RIGHT);
    // The label's pointed right end, toward the price scale (drawn, so its edges stay 1px and sharp).
    const tip = (
        <svg className={classes.tip} width='8' height='20' viewBox='0 0 8 20' aria-hidden='true'>
            <path d='M0 .5h1.5L7.4 10 1.5 19.5H0' fill={LABEL_BG} stroke='currentColor'/>
        </svg>
    );
    const pnlAt = (it: IItem, entry: number, price: number) =>
        (price - entry) * (it.side === 'buy' ? 1 : -1) * it.qty * paper.lotSize;

    const zones: JSX.Element[] = [];
    const lines: JSX.Element[] = [];
    const labels: JSX.Element[] = [];

    const axis = (key: string, y: number, color: string, price: number) => (
        <span key={`${key}-axis`} className={classes.axis} style={{left: plot + 1, top: y, background: color}}>
            {g.format(price)}
        </span>
    );
    const line = (key: string, y: number, color: string, dashed: boolean, drag?: object) => [
        <div key={`${key}-line`} className={classNames(classes.line, {[classes.dashed]: dashed})}
             style={{top: y, width: plot, borderTopColor: color}}/>,
        drag ? <div key={`${key}-grip`} className={classes.grip} style={{top: y, width: plot}} {...drag}/> : null,
    ];

    for (const it of items) {
        const lv = levelsOf(it);
        const yE = g.y(lv.entry);
        if (yE === null) {
            continue;
        }
        const color = it.side === 'buy' ? BUY : SELL;
        const x0 = Math.min(Math.max(g.x(it.time) ?? 0, 0), plot);
        const zone = (key: string, price: number | null, fill: string) => {
            const y = price === null ? null : g.y(price);
            if (y === null) {
                return;
            }
            zones.push(<div key={key} className={classes.zone}
                            style={{left: x0, width: plot - x0, top: Math.min(y, yE), height: Math.abs(y - yE), background: fill}}/>);
        };
        zone(`${it.id}-tpz`, lv.tp, TP_ZONE);
        zone(`${it.id}-slz`, lv.sl, SL_ZONE);

        // Entry: an order is dragged by its line; a position's entry is fixed.
        const movable = !!it.order || it.draft;
        const entryDrag = movable ? dragProps(it, 'entry', lv.entry) : undefined;
        lines.push(...line(it.id, yE, color, movable, entryDrag).filter(Boolean) as JSX.Element[]);
        lines.push(axis(it.id, yE, color, lv.entry));

        const pnl = it.position?.pnl ?? null;
        // A draft is a limit or a stop by where it sits against the market (it never fills on sending).
        const market = g.market();
        const orderType = it.order?.type ?? (market === null ? 'limit' : pendingType(it.side, lv.entry, market));
        const editing = qtyEdit?.id === it.id;
        const bracketButton = (kind: 'tp' | 'sl') => (lv[kind] === null
            ? (
                <button type='button' className={classNames(classes.part, classes.button, classes.drag)}
                        title={translate(kind === 'tp' ? 'paper_add_tp' : 'paper_add_sl')} disabled={paper.disabled}
                        {...dragProps(it, kind, lv.entry)}
                        onClick={(e) => {
                            // keyboard (Enter / Space): the pointer path above does not run
                            if (e.detail === 0) {
                                const base = pending[it.id] ?? {entry: it.entry, tp: it.tp, sl: it.sl};
                                send(it, {...base, [kind]: defaults(it, base)[kind]});
                            }
                        }}>
                    {kind === 'tp' ? 'TP' : 'SL'}
                </button>
            )
            : null);
        const grip = movable
            ? (
                <span className={classNames(classes.part, classes.grip2, classes.drag)} title={translate('paper_drag_order')}
                      {...dragProps(it, 'entry', lv.entry)} aria-hidden='true'/>
            )
            : null;
        // TradingView: [⊖] [Sell] [⋮⋮ 200 | Limit >] for an order, [⊖] [⋮⋮ 200 | +7,440.20 USD >] for a position.
        labels.push(
            <div key={`${it.id}-label`} className={classes.label} style={{left: labelX, top: yE, color}}>
                {it.draft
                    ? (
                        <button type='button' className={classes.circle} title={translate('paper_draft_cancel')}
                                aria-label={translate('paper_draft_cancel')} onClick={onDraftCancel}>
                            <span aria-hidden='true'/>
                        </button>
                    )
                    : (
                        <button type='button' className={classes.circle} disabled={paper.disabled}
                                title={translate(it.order ? 'paper_cancel_order' : 'paper_close_position')}
                                aria-label={translate(it.order ? 'paper_cancel_order' : 'paper_close_position')}
                                onClick={() => (it.order ? paper.onCancel(it.id) : paper.onClose(it.id))}>
                            <span aria-hidden='true'/>
                        </button>
                    )}
                {movable
                    ? (
                        <span className={classNames(classes.side, classes.drag)}
                              style={{background: color, ['--glow' as string]: `${color}99`, ['--halo' as string]: `${color}40`}}
                              title={translate('paper_drag_order')} {...dragProps(it, 'entry', lv.entry)}>
                            {translate(it.side === 'buy' ? 'paper_buy' : 'paper_sell')}
                        </span>
                    )
                    : null}
                <span className={classNames(classes.box, {[classes.draft]: it.draft})}>
                    {grip}
                    <button type='button' className={classNames(classes.part, classes.button, {[classes.partOn]: editing})}
                            disabled={paper.disabled} title={translate(movable ? 'paper_qty_edit' : 'paper_add_contracts')}
                            onClick={() => (movable
                                ? setQtyEdit(editing ? null : {id: it.id, value: String(it.qty)})
                                : it.position && paper.onAdd(it.position))}>
                        {fmtQty(it.qty)}{it.position ? ' +' : ''}
                    </button>
                    {movable
                        ? (
                            <span className={classNames(classes.part, classes.divided, classes.drag)} {...dragProps(it, 'entry', lv.entry)}>
                                {translate(`paper_type_${orderType}`)}
                            </span>
                        )
                        : (
                            <span className={classNames(classes.part, classes.divided, (pnl ?? 0) >= 0 ? classes.up : classes.down)}>
                                {fmtMoney(pnl, true)}<small className={classes.unit}>USD</small>
                            </span>
                        )}
                    {bracketButton('tp')}
                    {bracketButton('sl')}
                    {it.draft
                        ? (
                            <button type='button' className={classNames(classes.part, classes.button, classes.send)}
                                    disabled={paper.disabled} title={translate('paper_draft_send')}
                                    aria-label={translate('paper_draft_send')} onClick={onDraftSend}>
                                ✓
                            </button>
                        )
                        : null}
                    {tip}
                </span>
            </div>,
        );

        // TradingView's "Order size" window under the label: units, their value, the share of the balance.
        if (editing && qtyEdit) {
            const lots = Number(qtyEdit.value.replace(',', '.')) || 0;
            const value = lots * paper.lotSize * lv.entry;
            labels.push(
                <div key={`${it.id}-size`} className={classes.sizePop} style={{left: labelX, top: yE + 16}}
                     role='dialog' aria-label={translate('paper_order_size')}
                     onKeyDown={(e) => e.key === 'Escape' && setQtyEdit(null)}>
                    <div className={classes.sizeHead}>
                        {translate('paper_order_size')}
                        <button type='button' className={classes.sizeClose} onClick={() => setQtyEdit(null)}
                                aria-label={translate('paper_close')}>
                            <svg width='14' height='14' viewBox='0 0 14 14' aria-hidden='true'>
                                <path d='M3 3l8 8M11 3l-8 8' stroke='currentColor' strokeWidth='1.3' strokeLinecap='round'/>
                            </svg>
                        </button>
                    </div>
                    <span className={classes.sizeLabel}>{translate('paper_qty')}</span>
                    <div className={classes.sizeField}>
                        <QtyInputComponent autoFocus openList={false} size='middle' className={classes.sizeInput} value={qtyEdit.value}
                                           lotSize={paper.lotSize} ariaLabel={translate('paper_qty_edit')}
                                           suffix={translate(paper.lotSize <= 10 ? 'paper_contracts' : 'paper_lots')}
                                           onChange={(v) => setQtyEdit({id: it.id, value: v})}
                                           onPick={(v) => commitQty(it, v)}
                                           onKeyDown={(e) => handleQtyKey(it, e)}/>
                        <span className={classes.sizeValue}>{fmtMoney(value)}<small>USD</small></span>
                    </div>
                    <div className={classes.sizeInfo}>
                        <span>{translate('paper_units')}<b>{fmtQty(lots * paper.lotSize)}</b></span>
                        <span>{translate('paper_trade_value')}<b>{fmtMoney(value)}<small>USD</small></b></span>
                        <span>{translate('paper_balance_pct')}<b>{paper.balance > 0 ? `${((value / paper.balance) * 100).toFixed(2)}%` : '—'}</b></span>
                    </div>
                    <button type='button' className={classes.sizeOk} onClick={() => commitQty(it)}>
                        {translate('paper_qty_ok')}
                    </button>
                </div>,
            );
        }

        // TradingView's bracket on the right of the labels: a line from SL to TP, a ring on each level.
        const levelYs = [lv.tp, lv.sl].map((p) => (p === null ? null : g.y(p))).filter((v): v is number => v !== null);
        if (levelYs.length) {
            const bx = Math.min(plot - 12, labelX + 44);
            const top = Math.min(yE, ...levelYs);
            const bottom = Math.max(yE, ...levelYs);
            zones.push(<div key={`${it.id}-bracket`} className={classes.bracket}
                            style={{left: bx, top, height: bottom - top, borderColor: color}}/>);
            ([['tp', lv.tp, TP], ['sl', lv.sl, SL]] as const).forEach(([k, p, c]) => {
                const y = p === null ? null : g.y(p);
                if (y !== null) {
                    zones.push(<span key={`${it.id}-knob-${k}`} className={classes.knob} style={{left: bx, top: y, borderColor: c}}/>);
                }
            });
            zones.push(<span key={`${it.id}-knob-e`} className={classes.knob}
                             style={{left: bx, top: yE, borderColor: color, background: color}}/>);
        }

        // TP / SL: their own lines, dragged freely; × removes the bracket.
        (['tp', 'sl'] as const).forEach((kind) => {
            const price = lv[kind];
            const y = price === null ? null : g.y(price);
            if (price === null || y === null) {
                return;
            }
            const c = kind === 'tp' ? TP : SL;
            const key = `${it.id}-${kind}`;
            const handlers = dragProps(it, kind, price);
            lines.push(...line(key, y, c, true, handlers).filter(Boolean) as JSX.Element[]);
            lines.push(axis(key, y, c, price));
            const value = pnlAt(it, lv.entry, price);
            labels.push(
                <div key={`${key}-label`} className={classes.label} style={{left: labelX, top: y, color: c}}>
                    <button type='button' className={classes.circle} disabled={paper.disabled}
                            title={translate(kind === 'tp' ? 'paper_remove_tp' : 'paper_remove_sl')}
                            aria-label={translate(kind === 'tp' ? 'paper_remove_tp' : 'paper_remove_sl')}
                            onClick={() => send(it, {...(pending[it.id] ?? {entry: it.entry, tp: it.tp, sl: it.sl}), [kind]: null})}>
                        <span aria-hidden='true'/>
                    </button>
                    <span className={classes.box} title={translate(kind === 'tp' ? 'paper_tp' : 'paper_sl')}>
                        <span className={classNames(classes.part, classes.grip2, classes.drag)} {...handlers} aria-hidden='true'/>
                        <span className={classNames(classes.part, classes.drag)} {...handlers}>{fmtQty(it.qty)}</span>
                        <span className={classNames(classes.part, classes.divided, classes.drag)} {...handlers}>
                            {fmtMoney(value, true)}<small className={classes.unit}>USD</small>
                        </span>
                        {tip}
                    </span>
                </div>,
            );
        });
    }

    const style: CSSProperties | undefined = drag ? {cursor: 'ns-resize'} : undefined;
    return (
        <div ref={rootRef} className={classes.root} style={style}>
            {zones}
            {lines}
            {labels}
        </div>
    );
}

export default PaperOverlayComponent;
