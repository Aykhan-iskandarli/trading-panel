import {KeyboardEvent, PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Button, InputNumber, Modal, Table} from 'antd';
import type {ColumnsType} from 'antd/es/table';
import classNames from 'classnames';
import {useStore} from 'store/store.config';
import {formatTime} from 'core/helpers/time-zone';
import useLocalization from 'assets/lang';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import colors from 'assets/styles/abstracts/color';
import {usePaperAction} from '../../actions/paper.mutation';
import {PaperOrderModel, PaperPositionModel, PaperTradeModel} from '../../models/paper-account.model';
import {fmtMoney, fmtPrice, fmtQty, paperStats, priceDigits, symbolName} from '../../helpers/paper';
import {usePaperPanelStyles} from './paper-panel.style';
import {IPaperPanel, IPriceCell} from './paper-panel';

const OPEN_KEY = 'zen.paperOpen';
const HEIGHT_KEY = 'zen.paperHeight';
const MIN_HEIGHT = 140;
const COLLAPSE_AT = 70;
const maxHeight = () => Math.max(MIN_HEIGHT, Math.round(window.innerHeight * 0.75));
const clampHeight = (h: number) => Math.min(maxHeight(), Math.max(MIN_HEIGHT, Math.round(h)));

// A price edited in place: Enter or leaving the field saves it, an empty TP / SL removes it.
function PriceCell({value, onCommit, clearable = true}: IPriceCell) {
    const classes = usePaperPanelStyles();
    const [draft, setDraft] = useState<number | null>(value);
    useEffect(() => setDraft(value), [value]);
    const digits = priceDigits(value ?? draft ?? 1);

    const commit = useCallback(() => {
        if (draft === value || (!clearable && draft === null)) {
            setDraft(value);
            return;
        }
        onCommit(draft);
    }, [draft, value, clearable, onCommit]);
    const handleKey = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            commit();
            const el = e.currentTarget;
            window.setTimeout(() => el.blur());
        } else if (e.key === 'Escape') {
            setDraft(value);
        }
    }, [commit, value]);

    return (
        <InputNumber size='small' className={classes.cell} value={draft} onChange={setDraft} onBlur={commit}
                     onKeyDown={handleKey} precision={digits} step={10 ** -digits} min={0} placeholder='—'/>
    );
}

const pnlClass = (v: number | null, up: string, down: string) => (v === null || v === 0 ? undefined : v > 0 ? up : down);

// Demo account under the charts (TradingView's Paper Trading): balance, positions, orders, journal, stats.
function PaperPanelComponent({account, data, waiting, timeZone}: IPaperPanel) {

    const translate = useLocalization();
    const classes = usePaperPanelStyles();
    const lang = useStore('lang');
    const action = usePaperAction(account);
    const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) === '1');
    const [height, setHeight] = useState(() => clampHeight(Number(localStorage.getItem(HEIGHT_KEY)) || 280));
    const [dragging, setDragging] = useState(false);
    const drag = useRef<{y: number; h: number; moved: boolean} | null>(null);
    const [tab, setTab] = useState('positions');
    const [resetOpen, setResetOpen] = useState(false);
    const [resetBalance, setResetBalance] = useState<number | null>(null);
    const [resetCommission, setResetCommission] = useState<number | null>(null);

    const handleToggle = useCallback(() => {
        setOpen((v) => {
            localStorage.setItem(OPEN_KEY, v ? '0' : '1');
            return !v;
        });
    }, []);

    // TradingView's bottom panel: its top edge drags the height; pulled down to the bar it collapses,
    // pulled up from the bar it opens again.
    const handleResizeStart = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = {y: e.clientY, h: open ? height : 0, moved: false};
        setDragging(true);
    }, [open, height]);
    const handleResizeMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        const d = drag.current;
        if (!d) return;
        const raw = d.h + (d.y - e.clientY);
        if (!d.moved && Math.abs(d.y - e.clientY) < 3) return;
        d.moved = true;
        if (raw < COLLAPSE_AT) {
            setOpen(false);
        } else {
            setOpen(true);
            setHeight(clampHeight(raw));
        }
    }, []);
    const handleResizeEnd = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
        if (!drag.current) return;
        drag.current = null;
        setDragging(false);
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    }, []);
    const handleResizeReset = useCallback(() => {
        setOpen(true);
        setHeight(clampHeight(280));
    }, []);

    useEffect(() => {
        if (dragging) return;
        localStorage.setItem(OPEN_KEY, open ? '1' : '0');
        localStorage.setItem(HEIGHT_KEY, String(height));
    }, [dragging, open, height]);

    // Keep the panel inside the window when the window gets smaller.
    useEffect(() => {
        const onResize = () => setHeight((h) => clampHeight(h));
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const handleOpenReset = useCallback(() => {
        setResetBalance(data?.initial ?? 10000);
        setResetCommission(data?.commission ?? 0);
        setResetOpen(true);
    }, [data]);
    const handleCloseReset = useCallback(() => setResetOpen(false), []);
    const handleReset = useCallback(() => {
        action.mutate(
            {kind: 'reset', body: {balance: resetBalance ?? 10000, commission: resetCommission ?? 0}},
            {onSuccess: () => setResetOpen(false)},
        );
    }, [action, resetBalance, resetCommission]);

    const time = useCallback((t: number) => (t ? formatTime(t, timeZone, lang) : '—'), [timeZone, lang]);
    const sideCell = useCallback((side: string) => (
        <span className={classes.side} style={{color: side === 'buy' ? colors.bull : colors.bear}}>
            {translate(side === 'buy' ? 'paper_buy' : 'paper_sell')}
        </span>
    ), [classes.side, translate]);

    const positionColumns = useMemo<ColumnsType<PaperPositionModel>>(() => [
        {title: translate('paper_col_symbol'), dataIndex: 'instrument', render: symbolName},
        {title: translate('paper_col_side'), dataIndex: 'side', render: sideCell},
        {title: translate('paper_qty'), dataIndex: 'qty', render: fmtQty},
        {title: translate('paper_col_entry'), dataIndex: 'entry', render: fmtPrice},
        {title: translate('paper_col_price'), dataIndex: 'price', render: fmtPrice},
        {
            title: translate('paper_tp'), dataIndex: 'tp',
            render: (_: unknown, p) => (
                <PriceCell value={p.tp} onCommit={(tp) => action.mutate({kind: 'editPosition', id: p.id, bracket: {tp, sl: p.sl}})}/>
            ),
        },
        {
            title: translate('paper_sl'), dataIndex: 'sl',
            render: (_: unknown, p) => (
                <PriceCell value={p.sl} onCommit={(sl) => action.mutate({kind: 'editPosition', id: p.id, bracket: {tp: p.tp, sl}})}/>
            ),
        },
        {
            title: translate('paper_col_pnl'), dataIndex: 'pnl',
            render: (v: number | null) => <b className={pnlClass(v, classes.up, classes.down)}>{fmtMoney(v, true)}</b>,
        },
        {title: translate('paper_col_time'), dataIndex: 'time', render: time},
        {
            key: 'close', align: 'right',
            render: (_: unknown, p) => (
                <Button size='small' onClick={() => action.mutate({kind: 'close', id: p.id})}>{translate('paper_close')}</Button>
            ),
        },
    ], [translate, sideCell, action, classes.up, classes.down, time]);

    const orderColumns = useMemo<ColumnsType<PaperOrderModel>>(() => [
        {title: translate('paper_col_symbol'), dataIndex: 'instrument', render: symbolName},
        {title: translate('paper_col_side'), dataIndex: 'side', render: sideCell},
        {title: translate('paper_col_type'), dataIndex: 'type', render: (t: string) => translate(`paper_type_${t}`)},
        {title: translate('paper_qty'), dataIndex: 'qty', render: fmtQty},
        {
            title: translate('paper_col_price'), dataIndex: 'price',
            render: (_: unknown, o) => (
                <PriceCell value={o.price} clearable={false}
                           onCommit={(price) => action.mutate({kind: 'editOrder', id: o.id, edit: {price, tp: o.tp, sl: o.sl}})}/>
            ),
        },
        {
            title: translate('paper_tp'), dataIndex: 'tp',
            render: (_: unknown, o) => (
                <PriceCell value={o.tp} onCommit={(tp) => action.mutate({kind: 'editOrder', id: o.id, edit: {tp, sl: o.sl}})}/>
            ),
        },
        {
            title: translate('paper_sl'), dataIndex: 'sl',
            render: (_: unknown, o) => (
                <PriceCell value={o.sl} onCommit={(sl) => action.mutate({kind: 'editOrder', id: o.id, edit: {tp: o.tp, sl}})}/>
            ),
        },
        {title: translate('paper_col_time'), dataIndex: 'time', render: time},
        {
            key: 'cancel', align: 'right',
            render: (_: unknown, o) => (
                <Button size='small' onClick={() => action.mutate({kind: 'cancelOrder', id: o.id})}>{translate('paper_cancel')}</Button>
            ),
        },
    ], [translate, sideCell, action, time]);

    const historyColumns = useMemo<ColumnsType<PaperTradeModel>>(() => [
        {title: translate('paper_col_symbol'), dataIndex: 'instrument', render: symbolName},
        {title: translate('paper_col_side'), dataIndex: 'side', render: sideCell},
        {title: translate('paper_qty'), dataIndex: 'qty', render: fmtQty},
        {title: translate('paper_col_entry'), dataIndex: 'entry', render: fmtPrice},
        {title: translate('paper_col_exit'), dataIndex: 'exit', render: fmtPrice},
        {title: translate('paper_col_reason'), dataIndex: 'reason', render: (r: string) => translate(`paper_reason_${r}`)},
        {
            title: translate('paper_col_pnl'), dataIndex: 'pnl',
            render: (v: number) => <b className={pnlClass(v, classes.up, classes.down)}>{fmtMoney(v, true)}</b>,
        },
        {title: 'R', key: 'r', render: (_: unknown, t) => (t.r === null ? '—' : `${t.r > 0 ? '+' : ''}${t.r.toFixed(2)}R`)},
        {title: translate('paper_col_commission'), dataIndex: 'commission', render: (v: number) => fmtMoney(v)},
        {title: translate('paper_col_open'), dataIndex: 'openTime', render: time},
        {title: translate('paper_col_close'), dataIndex: 'closeTime', render: time},
    ], [translate, sideCell, classes.up, classes.down, time]);

    const stats = useMemo(() => paperStats(data?.history ?? [], data?.initial ?? 0), [data]);
    const curvePath = useMemo(() => {
        const c = stats.curve;
        if (c.length < 2) {
            return '';
        }
        const lo = Math.min(...c);
        const hi = Math.max(...c);
        const span = hi - lo || 1;
        return c.map((v, i) => `${i ? 'L' : 'M'}${((i / (c.length - 1)) * 100).toFixed(2)},${(40 - ((v - lo) / span) * 40).toFixed(2)}`).join(' ');
    }, [stats]);

    const empty = (key: string) => <div className={classes.empty}>{translate(key)}</div>;
    const table = <T extends {id: string}>(rows: T[], columns: ColumnsType<T>, emptyKey: string) => (rows.length
        ? <Table<T> rowKey='id' size='small' dataSource={rows} columns={columns} pagination={false} scroll={{y: 150}}/>
        : empty(emptyKey));

    const tile = (label: string, value: string, tone: number | null = null) => (
        <div className={classes.tile}>
            {label}
            <b className={pnlClass(tone, classes.up, classes.down)}>{value}</b>
        </div>
    );

    const change = data ? data.equity - data.initial : 0;
    const realized = data ? data.balance - data.initial : 0;
    const tabs = [
        {
            key: 'positions',
            label: `${translate('paper_tab_positions')} (${data?.positions.length ?? 0})`,
            children: table(data?.positions ?? [], positionColumns, 'paper_nothing'),
        },
        {
            key: 'orders',
            label: `${translate('paper_tab_orders')} (${data?.orders.length ?? 0})`,
            children: table(data?.orders ?? [], orderColumns, 'paper_nothing'),
        },
        {
            key: 'history',
            label: translate('paper_trade_history'),
            children: table(data?.history ?? [], historyColumns, 'paper_nothing'),
        },
        {
            key: 'stats',
            label: translate('paper_tab_stats'),
            children: stats.trades
                ? (
                    <div className={classes.stats}>
                        {tile(translate('paper_stat_trades'), String(stats.trades))}
                        {tile(translate('paper_stat_winrate'), stats.winRate === null ? '—' : `${(stats.winRate * 100).toFixed(1)}%`)}
                        {tile(translate('paper_stat_net'), fmtMoney(stats.net, true), stats.net)}
                        {tile(translate('paper_stat_pf'), stats.profitFactor === null ? '∞' : stats.profitFactor.toFixed(2))}
                        {tile(translate('paper_stat_avg_win'), fmtMoney(stats.avgWin), stats.avgWin)}
                        {tile(translate('paper_stat_avg_loss'), fmtMoney(stats.avgLoss), stats.avgLoss)}
                        {tile(translate('paper_stat_avg_r'), stats.avgR === null ? '—' : `${stats.avgR.toFixed(2)}R`, stats.avgR)}
                        {tile(translate('paper_stat_best'), fmtMoney(stats.best, true), stats.best)}
                        {tile(translate('paper_stat_worst'), fmtMoney(stats.worst, true), stats.worst)}
                        {tile(translate('paper_stat_dd'), fmtMoney(-stats.maxDrawdown), -stats.maxDrawdown)}
                        <div className={classes.curve} title={translate('paper_stat_curve')}>
                            <svg viewBox='0 0 100 40' preserveAspectRatio='none' aria-label={translate('paper_stat_curve')}>
                                <path d={curvePath} fill='none' stroke={stats.net >= 0 ? colors.bull : colors.bear}
                                      strokeWidth={1.5} vectorEffect='non-scaling-stroke'/>
                            </svg>
                        </div>
                    </div>
                )
                : empty('paper_empty_history'),
        },
    ];

    // TradingView's account strip: the account (pill) with its balance, then each figure as "title value".
    const summary = (
        <span className={classes.summary}>
            <span className={classNames(classes.account, {[classes.badgeReplay]: account === 'replay'})}>
                {translate(account === 'replay' ? 'paper_account_replay' : 'paper_account_live')}
                <b>{fmtMoney(data?.balance)}</b>
                <small>USD</small>
            </span>
            <span className={classes.metric}>
                {translate('paper_unrealized')}
                <b className={pnlClass(data?.openPnl ?? null, classes.up, classes.down)}>{fmtMoney(data?.openPnl ?? 0)}</b>
            </span>
            <span className={classes.metric}>
                {translate('paper_realized')}
                <b className={pnlClass(realized, classes.up, classes.down)}>{fmtMoney(realized)}</b>
            </span>
            <span className={classes.metric}>{translate('paper_equity')}<b>{fmtMoney(data?.equity)}</b></span>
            <span className={classes.metric}>
                {translate('paper_change')}
                <b className={pnlClass(change, classes.up, classes.down)}>
                    {fmtMoney(change, true)}
                    {data?.initial ? ` (${((change / data.initial) * 100).toFixed(2)}%)` : ''}
                </b>
            </span>
        </span>
    );
    return (
        <section className={classNames(classes.panel, {[classes.panelDragging]: dragging})}
                 aria-label={translate('paper_title')} data-tour='paper'>
            <div className={classNames(classes.resizer, {[classes.resizerOn]: dragging})} role='separator'
                 aria-orientation='horizontal' aria-label={translate('paper_resize')}
                 onPointerDown={handleResizeStart} onPointerMove={handleResizeMove}
                 onPointerUp={handleResizeEnd} onPointerCancel={handleResizeEnd}
                 onDoubleClick={handleResizeReset}/>
            <div className={classes.header}>
                <button type='button' className={classes.title} onClick={handleToggle} aria-expanded={open}>
                    {translate('paper_trading')}
                    <svg width='12' height='12' viewBox='0 0 12 12' aria-hidden='true'
                         style={{transform: open ? 'rotate(180deg)' : 'none'}}>
                        <path d='M2.5 4.5 6 8 9.5 4.5' fill='none' stroke='currentColor' strokeWidth='1.3'/>
                    </svg>
                </button>
                {!open ? summary : null}
                {waiting ? <span className={classes.note}>{translate('paper_replay_wait')}</span> : null}
                <span className={classes.spacer}/>
                <button type='button' className={classes.iconButton} onClick={handleOpenReset}
                        title={translate('paper_reset')} aria-label={translate('paper_reset')}>
                    <DrawingToolIcon name='settings' size={16}/>
                </button>
                <button type='button' className={classes.iconButton} onClick={handleToggle} aria-expanded={open}
                        title={translate(open ? 'paper_collapse' : 'paper_expand')}
                        aria-label={translate(open ? 'paper_collapse' : 'paper_expand')}>
                    <svg width='14' height='14' viewBox='0 0 14 14' aria-hidden='true'
                         style={{transform: open ? 'rotate(180deg)' : 'none'}}>
                        <path d='M3 8.5 7 4.5 11 8.5' fill='none' stroke='currentColor' strokeWidth='1.3'/>
                    </svg>
                </button>
            </div>
            {open
                ? (
                    <div className={classes.body} style={{height}}>
                        <div className={classes.summaryBar}>{summary}</div>
                        <div className={classes.pills} role='tablist'>
                            {tabs.map((t) => (
                                <button key={t.key} type='button' role='tab' aria-selected={tab === t.key}
                                        className={classNames(classes.pill, {[classes.pillOn]: tab === t.key})}
                                        onClick={() => setTab(t.key)}>
                                    {t.label}
                                </button>
                            ))}
                        </div>
                        <div className={classes.content}>{tabs.find((t) => t.key === tab)?.children}</div>
                    </div>
                )
                : null}
            <Modal open={resetOpen} title={translate('paper_reset_title')} onCancel={handleCloseReset} onOk={handleReset}
                   okText={translate('paper_reset_ok')} cancelText={translate('draw_set_cancel')}
                   confirmLoading={action.isLoading} width={400} centered>
                <p className={classes.note}>{translate('paper_reset_desc')}</p>
                <label className={classes.field}>
                    {translate('paper_reset_balance')}
                    <InputNumber value={resetBalance} onChange={setResetBalance} min={100} step={1000} style={{width: '100%'}}/>
                </label>
                <label className={classes.field}>
                    {translate('paper_reset_commission')}
                    <InputNumber value={resetCommission} onChange={setResetCommission} min={0} step={0.5} style={{width: '100%'}}/>
                </label>
            </Modal>
        </section>
    );
}

export default PaperPanelComponent;
