import {useCallback, useEffect, useMemo, useState} from 'react';
import {Checkbox, InputNumber} from 'antd';
import {CheckboxChangeEvent} from 'antd/es/checkbox';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import {useGetPaperPrice} from '../../actions/paper.query';
import {usePaperAction} from '../../actions/paper.mutation';
import {IPaperOrderType, IPaperSide} from '../../models/paper-account.model';
import {
    fmtMoney, fmtPrice, fmtQty, pendingType, priceDigits, readInstantOrders, readPaperQty, saveInstantOrders, symbolName,
} from '../../helpers/paper';
import QtyInputComponent from '../qty-input/qty-input.component';
import {useOrderTicketStyles} from './order-ticket.style';
import {IOrderTicket} from './order-ticket';

// TradingView's order panel, docked on the right: sell / buy with the spread, market / limit / stop,
// price, size in lots (or from the risk %), the trade's numbers, exits (TP / SL) and the place button.
function OrderTicketComponent({account, ticket, lotSize, balance, onPlaced, onClose}: IOrderTicket) {

    const translate = useLocalization();
    const classes = useOrderTicketStyles();
    const {data: quote} = useGetPaperPrice(account, ticket.instrument);
    const action = usePaperAction(account);
    const market = quote?.price ?? null;

    const [side, setSide] = useState<IPaperSide>(ticket.side);
    // A price without a type (a drawing): limit or stop follows from the market, once it is known.
    const [type, setType] = useState<IPaperOrderType | null>(ticket.type ?? (ticket.price ? null : 'market'));
    const [price, setPrice] = useState<number | null>(ticket.price ?? null);
    const [qty, setQtyValue] = useState<number | null>(ticket.qty ?? readPaperQty(ticket.instrument, lotSize));
    const [qtyText, setQtyText] = useState(String(qty ?? ''));
    const setQty = useCallback((v: number | null) => {
        setQtyValue(v);
        setQtyText(v === null ? '' : String(v));
    }, []);
    const [instant, setInstant] = useState(readInstantOrders);
    const [riskPct, setRiskPct] = useState<number | null>(null);
    const [tpOn, setTpOn] = useState(ticket.tp !== undefined && ticket.tp !== null);
    const [slOn, setSlOn] = useState(ticket.sl !== undefined && ticket.sl !== null);
    const [tp, setTp] = useState<number | null>(ticket.tp ?? null);
    const [sl, setSl] = useState<number | null>(ticket.sl ?? null);

    useEffect(() => {
        if (type === null && market !== null && price !== null) {
            setType(pendingType(side, price, market));
        }
    }, [type, market, price, side]);

    const digits = priceDigits(market ?? price ?? 1);
    const step = 10 ** -digits;
    const shownType = type ?? 'limit';
    const entry = shownType === 'market' ? market : price;

    // Pending price / brackets start near the market when switched on without a value.
    useEffect(() => {
        if (market === null) {
            return;
        }
        if (shownType !== 'market' && price === null) {
            setPrice(Number(market.toFixed(digits)));
        }
    }, [shownType, market, price, digits]);

    const offset = (entry ?? 0) * 0.002;
    const handleTpOn = useCallback((e: CheckboxChangeEvent) => {
        setTpOn(e.target.checked);
        if (e.target.checked && tp === null && entry !== null) {
            setTp(Number((entry + (side === 'buy' ? 2 : -2) * offset).toFixed(digits)));
        }
    }, [tp, entry, side, offset, digits]);
    const handleSlOn = useCallback((e: CheckboxChangeEvent) => {
        setSlOn(e.target.checked);
        if (e.target.checked && sl === null && entry !== null) {
            setSl(Number((entry + (side === 'buy' ? -1 : 1) * offset).toFixed(digits)));
        }
    }, [sl, entry, side, offset, digits]);

    const riskPerLot = slOn && sl !== null && entry !== null ? Math.abs(entry - sl) * lotSize : null;
    const rewardPerLot = tpOn && tp !== null && entry !== null ? Math.abs(tp - entry) * lotSize : null;

    // Risk % -> qty (needs an SL); the qty field stays the source of truth.
    const handleRiskPct = useCallback((v: number | null) => {
        setRiskPct(v);
        if (v && riskPerLot) {
            setQty(Number(((balance * v) / 100 / riskPerLot).toFixed(2)) || 0.01);
        }
    }, [riskPerLot, balance, setQty]);
    const handleQtyText = useCallback((text: string) => {
        setQtyText(text);
        const v = Number(text.replace(',', '.'));
        setQtyValue(text !== '' && Number.isFinite(v) && v > 0 ? Number(v.toFixed(2)) : null);
        setRiskPct(null);
    }, []);
    const handleInstant = useCallback((e: CheckboxChangeEvent) => {
        setInstant(e.target.checked);
        saveInstantOrders(e.target.checked);
    }, []);

    const summary = useMemo(() => {
        const q = qty ?? 0;
        const risk = riskPerLot === null ? null : riskPerLot * q;
        const reward = rewardPerLot === null ? null : rewardPerLot * q;
        return {
            risk,
            reward,
            rr: risk && reward !== null ? reward / risk : null,
            pct: risk !== null && balance > 0 ? (risk / balance) * 100 : null,
        };
    }, [qty, riskPerLot, rewardPerLot, balance]);

    const canSubmit = !!qty && qty > 0 && (shownType === 'market' ? market !== null : price !== null)
        && (!tpOn || tp !== null) && (!slOn || sl !== null) && !action.isLoading;

    const handleSubmit = useCallback(() => {
        if (!canSubmit) {
            return;
        }
        action.mutate({
            kind: 'order',
            order: {
                instrument: ticket.instrument,
                side,
                type: shownType,
                qty: qty ?? 0,
                price: shownType === 'market' ? null : price,
                tp: tpOn ? tp : null,
                sl: slOn ? sl : null,
            },
        }, {
            onSuccess: () => {
                onPlaced(ticket.instrument, qty ?? 0);
                onClose();
            },
        });
    }, [canSubmit, action, ticket.instrument, side, shownType, qty, price, tpOn, tp, slOn, sl, onPlaced, onClose]);

    const handleType = useCallback((v: IPaperOrderType) => setType(v), []);
    const handleBuy = useCallback(() => setSide('buy'), []);
    const handleSell = useCallback(() => setSide('sell'), []);

    const typeOptions = useMemo(() => (['market', 'limit', 'stop'] as IPaperOrderType[])
        .map((t) => ({value: t, label: translate(`paper_type_${t}`)})), [translate]);

    const priceInput = (value: number | null, onChange: (v: number | null) => void, disabled = false) => (
        <InputNumber className={classes.input} value={value} onChange={onChange} step={step} precision={digits}
                     disabled={disabled} min={0} size='middle'/>
    );

    const [exitsOpen, setExitsOpen] = useState(true);
    const handleExits = useCallback(() => setExitsOpen((v) => !v), []);
    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', key);
        return () => window.removeEventListener('keydown', key);
    }, [onClose]);

    return (
        <aside className={classes.panel} role='dialog'
               aria-label={`${symbolName(ticket.instrument)} · ${translate(account === 'replay' ? 'paper_account_replay' : 'paper_account_live')}`}>
            <header className={classes.head}>
                <span className={classes.symbol}>
                    {symbolName(ticket.instrument)}
                    <small>{translate(account === 'replay' ? 'paper_account_replay' : 'paper_account_live')}</small>
                </span>
                <button type='button' className={classes.close} onClick={onClose} aria-label={translate('paper_close')}>
                    <svg width='18' height='18' viewBox='0 0 18 18' aria-hidden='true'>
                        <path d='M4 4l10 10M14 4L4 14' stroke='currentColor' strokeWidth='1.3' strokeLinecap='round'/>
                    </svg>
                </button>
            </header>
            <div className={classes.body}>
                {ticket.confirm ? <div className={classes.confirm}>{translate('paper_confirm_title')}</div> : null}
                <div className={classes.sides}>
                    <button type='button' className={classNames(classes.side, {[classes.sell]: side === 'sell'})}
                            onClick={handleSell} aria-pressed={side === 'sell'}>
                        <span>{translate('paper_sell')}</span>
                        <b>{fmtPrice(market)}</b>
                    </button>
                    <span className={classes.spread} title={translate('paper_spread')}>{(0).toFixed(1)}</span>
                    <button type='button' className={classNames(classes.side, classes.sideRight, {[classes.buy]: side === 'buy'})}
                            onClick={handleBuy} aria-pressed={side === 'buy'}>
                        <span>{translate('paper_buy')}</span>
                        <b>{fmtPrice(market)}</b>
                    </button>
                </div>
                <div className={classes.tabs} role='tablist'>
                    {typeOptions.map((o) => (
                        <button key={o.value} type='button' role='tab' aria-selected={shownType === o.value}
                                className={classNames(classes.tab, {[classes.tabOn]: shownType === o.value})}
                                onClick={() => handleType(o.value)}>
                            {o.label}
                        </button>
                    ))}
                </div>

                {shownType !== 'market'
                    ? (
                        <label className={classes.field}>
                            <span className={classes.label}>{translate(shownType === 'limit' ? 'paper_limit_price' : 'paper_stop_price')}</span>
                            {priceInput(price, setPrice)}
                        </label>
                    )
                    : null}
                <div className={classes.field}>
                    <span className={classes.label}>{translate('paper_qty')}</span>
                    <QtyInputComponent className={classes.input} value={qtyText} lotSize={lotSize} onChange={handleQtyText}
                                       suffix={translate(lotSize <= 10 ? 'paper_contracts' : 'paper_lots')}
                                       ariaLabel={translate('paper_qty')}/>
                </div>

                <div className={classes.info}>
                    <span>{translate('paper_units')}<b>{fmtQty((qty ?? 0) * lotSize)}</b></span>
                    <span>{translate('paper_trade_value')}<b>{entry === null ? '—' : fmtMoney((qty ?? 0) * lotSize * entry)}</b></span>
                    <span>{translate('paper_risk')}
                        <b className={classes.loss}>
                            {summary.risk === null ? '—' : `${fmtMoney(summary.risk)}${summary.pct === null ? '' : ` (${summary.pct.toFixed(2)}%)`}`}
                        </b>
                    </span>
                    <span>{translate('paper_reward')}<b className={classes.profit}>{fmtMoney(summary.reward)}</b></span>
                    <span>{translate('draw_pos_rr')}<b>{summary.rr === null ? '—' : summary.rr.toFixed(2)}</b></span>
                </div>

                <button type='button' className={classes.exitsHead} onClick={handleExits} aria-expanded={exitsOpen}>
                    {translate('paper_exits')}
                    <svg width='18' height='18' viewBox='0 0 18 18' aria-hidden='true'
                         style={{transform: exitsOpen ? 'none' : 'rotate(180deg)'}}>
                        <path d='M5 11l4-4 4 4' fill='none' stroke='currentColor' strokeWidth='1.3' strokeLinecap='round'/>
                    </svg>
                </button>
                {exitsOpen
                    ? (
                        <>
                            <div className={classes.field}>
                                <Checkbox className={classes.label} checked={tpOn} onChange={handleTpOn}>{translate('paper_tp')}</Checkbox>
                                {priceInput(tp, setTp, !tpOn)}
                            </div>
                            <div className={classes.field}>
                                <Checkbox className={classes.label} checked={slOn} onChange={handleSlOn}>{translate('paper_sl')}</Checkbox>
                                {priceInput(sl, setSl, !slOn)}
                            </div>
                            <label className={classes.field}>
                                <span className={classes.label}>{translate('paper_risk_pct')}</span>
                                <InputNumber className={classes.input} value={riskPct} onChange={handleRiskPct} min={0.01} max={100}
                                             step={0.25} disabled={!riskPerLot} suffix='%'
                                             placeholder={riskPerLot ? '' : translate('paper_risk_needs_sl')}/>
                            </label>
                        </>
                    )
                    : null}
            </div>
            <footer className={classes.foot}>
                <button type='button' disabled={!canSubmit} onClick={handleSubmit}
                        className={classNames(classes.submit, side === 'buy' ? classes.submitBuy : classes.submitSell)}>
                    {translate(side === 'buy' ? 'paper_submit_buy' : 'paper_submit_sell', {
                        qty: fmtQty(qty ?? 0),
                        type: translate(`paper_type_${shownType}`),
                    })}
                </button>
                <Checkbox className={classes.instant} checked={instant} onChange={handleInstant}>
                    {translate('paper_instant')}
                </Checkbox>
            </footer>
        </aside>
    );
}

export default OrderTicketComponent;
