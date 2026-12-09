import {useCallback, useMemo, useState} from 'react';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import ChevronDownIcon from 'assets/images/icons/chevron-down.icon';
import SymbolLogo from 'assets/images/icons/symbol-logo.icon';
import InstrumentModel from '../../models/instrument.model';
import QuoteModel from '../../models/quote.model';
import {formatPrice, symbolOf} from '../symbol-search/symbol-search.component';
import {useWatchlistStyles} from './watchlist.style';
import {IWatchlist} from './watchlist';

const KINDS = ['metal', 'futures', 'index', 'forex', 'crypto'];
const CLOSED_KEY = 'zen.watchlistClosed';

const signed = (value: number, text: string) => `${value > 0 ? '+' : ''}${text}`;
// The change keeps the price's decimals (3769.71 -> +8.85, 1.08412 -> +0.00123).
const digitsOf = (price: number) => (price >= 1000 ? 2 : price >= 10 ? 3 : 5);
const changeText = (change: number, price: number) => {
    const d = digitsOf(price);
    return `${change > 0 ? '+' : change < 0 ? '-' : ''}${Math.abs(change).toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d})}`;
};

interface IRowQuote {
    last: number | null;
    change: number | null;
    pct: number | null;
}

const quoteOf = (q: QuoteModel | undefined): IRowQuote => {
    const last = q?.price ?? null;
    const prev = q?.prevClose ?? null;
    return {
        last,
        change: last !== null && prev !== null ? last - prev : null,
        pct: q?.changePct ?? (last !== null && prev ? ((last - prev) / prev) * 100 : null),
    };
};

// TradingView's right-hand Watchlist: symbols by section (Symbol / Last / Chg / Chg%), the chosen
// symbol's details under it. A click opens the symbol on the main chart.
function WatchlistComponent({instruments, quotes, current, onSelect}: IWatchlist) {

    const translate = useLocalization();
    const classes = useWatchlistStyles();
    const [closed, setClosed] = useState<string[]>(() => {
        try {
            return JSON.parse(localStorage.getItem(CLOSED_KEY) ?? '[]') ?? [];
        } catch {
            return [];
        }
    });

    const byId = useMemo(() => new Map((quotes ?? []).map((q) => [q.instrument, q])), [quotes]);
    const sections = useMemo(
        () => KINDS.map((kind) => ({kind, items: instruments.filter((i) => i.kind === kind)})).filter((s) => s.items.length),
        [instruments],
    );

    const handleSection = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        const kind = e.currentTarget.value;
        setClosed((prev) => {
            const next = prev.includes(kind) ? prev.filter((k) => k !== kind) : [...prev, kind];
            localStorage.setItem(CLOSED_KEY, JSON.stringify(next));
            return next;
        });
    }, []);

    const handleRow = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        onSelect(e.currentTarget.value);
    }, [onSelect]);

    const tone = (v: number | null) => (v === null || v === 0 ? undefined : v > 0 ? classes.up : classes.down);
    const logo = (i: InstrumentModel) => <SymbolLogo id={i.id ?? ''} size={18} className={classes.logo}/>;

    const selected = instruments.find((i) => i.id === current) ?? null;
    const sq = quoteOf(selected ? byId.get(selected.id) : undefined);

    return (
        <aside className={classes.panel} aria-label={translate('watchlist')}>
            <div className={classes.header}>{translate('watchlist')}</div>
            <div className={classes.columns}>
                <span>{translate('wl_symbol')}</span>
                <span>{translate('wl_last')}</span>
                <span>{translate('wl_chg')}</span>
                <span>{translate('wl_chg_pct')}</span>
            </div>
            <div className={classes.list} role='list'>
                {sections.map((s) => {
                    const isClosed = closed.includes(s.kind);
                    return (
                        <div key={s.kind}>
                            <button type='button' value={s.kind} aria-expanded={!isClosed} onClick={handleSection}
                                    className={classNames(classes.section, {[classes.sectionClosed]: isClosed})}>
                                <ChevronDownIcon size={12}/>
                                {translate(`symbol_cat_${s.kind}`)}
                            </button>
                            {isClosed ? null : s.items.map((i) => {
                                const q = quoteOf(byId.get(i.id));
                                return (
                                    <button key={i.id} type='button' role='listitem' value={i.id ?? ''}
                                            aria-current={i.id === current ? 'true' : undefined}
                                            className={classNames(classes.row, {[classes.rowOn]: i.id === current})}
                                            onClick={handleRow}>
                                        <span className={classes.symbol}>{logo(i)}<span>{symbolOf(i)}</span></span>
                                        <span>{q.last !== null ? formatPrice(q.last) : '—'}</span>
                                        <span className={tone(q.change)}>
                                            {q.change !== null && q.last !== null ? changeText(q.change, q.last) : '—'}
                                        </span>
                                        <span className={tone(q.pct)}>{q.pct !== null ? `${signed(q.pct, q.pct.toFixed(2))}%` : '—'}</span>
                                    </button>
                                );
                            })}
                        </div>
                    );
                })}
            </div>
            {selected
                ? (
                    <div className={classes.details}>
                        <div className={classes.detailsTitle}>{logo(selected)}{symbolOf(selected)}</div>
                        <div className={classes.detailsName}>{selected.label ?? selected.id}</div>
                        <div className={classes.detailsKind}>{translate(`symbol_cat_${selected.kind ?? 'forex'}`)}</div>
                        <div className={classNames(classes.price, tone(sq.change))}>
                            {sq.last !== null ? formatPrice(sq.last) : '—'}
                        </div>
                        <div className={classNames(classes.change, tone(sq.change))}>
                            <span>{sq.change !== null && sq.last !== null ? changeText(sq.change, sq.last) : ''}</span>
                            <span>{sq.pct !== null ? `${signed(sq.pct, sq.pct.toFixed(2))}%` : ''}</span>
                        </div>
                        <div className={classNames(classes.status, {[classes.statusOff]: !selected.live})}>
                            {translate(selected.live ? 'wl_live' : 'wl_history')}
                        </div>
                    </div>
                )
                : null}
        </aside>
    );
}

export default WatchlistComponent;
