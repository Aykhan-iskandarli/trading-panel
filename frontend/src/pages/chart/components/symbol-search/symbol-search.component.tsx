import {ChangeEvent, KeyboardEvent, MouseEvent, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Modal} from 'antd';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import SearchIcon from 'assets/images/icons/search.icon';
import StarIcon from 'assets/images/icons/star.icon';
import SymbolLogo from 'assets/images/icons/symbol-logo.icon';
import InstrumentModel from '../../models/instrument.model';
import QuoteModel from '../../models/quote.model';
import {useSymbolSearchStyles} from './symbol-search.style';
import {ISymbolCategory, ISymbolRow, ISymbolSearch} from './symbol-search';

const KINDS: ISymbolCategory[] = ['metal', 'futures', 'index', 'forex', 'crypto'];
const CHIPS: ISymbolCategory[] = ['all', 'favorites', ...KINDS];

// TradingView-like symbol: the part after the exchange ("OANDA:XAUUSD" -> "XAUUSD").
export const symbolOf = (i: InstrumentModel): string => (i.tvSymbol ?? i.id ?? '').split(':').pop() ?? '';
const exchangeOf = (i: InstrumentModel): string => (i.tvSymbol ?? '').split(':')[0] ?? '';

// Prices keep the precision traders read them with: 2 digits for gold or BTC, 3 for JPY, 5 for FX.
export const formatPrice = (price: number): string => {
    const digits = price >= 1000 ? 2 : price >= 10 ? 3 : 5;
    return price.toLocaleString('en-US', {minimumFractionDigits: digits, maximumFractionDigits: digits});
};

// TradingView paints the part that matches the search blue.
const highlight = (text: string, q: string, cls: string) => {
    const at = q ? text.toLowerCase().indexOf(q) : -1;
    if (at < 0) {
        return text;
    }
    return <>{text.slice(0, at)}<span className={cls}>{text.slice(at, at + q.length)}</span>{text.slice(at + q.length)}</>;
};

const formatChange = (pct: number): string => `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%`;

// Search text against symbol, id, name and partner names; symbols starting with it come first.
const matchScore = (i: InstrumentModel, q: string): number => {
    if (!q) {
        return 1;
    }
    const symbol = symbolOf(i).toLowerCase();
    if (symbol.startsWith(q)) {
        return 3;
    }
    if (symbol.includes(q) || (i.label ?? '').toLowerCase().includes(q)) {
        return 2;
    }
    return i.partners.some((p) => (p.name ?? '').toLowerCase().includes(q)) ? 1 : 0;
};

function SymbolSearchComponent({open, instruments, currentId, quotes, favorites, initialQuery = '', onSelect, onToggleFavorite, onClose}: ISymbolSearch) {
    const translate = useLocalization();
    const classes = useSymbolSearchStyles();
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<ISymbolCategory>('all');
    const [active, setActive] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    const quoteOf = useMemo(() => new Map((quotes ?? []).map((q) => [q.instrument, q])), [quotes]);

    const counts = useMemo(() => {
        const out: Record<string, number> = {all: instruments.length, favorites: 0};
        for (const i of instruments) {
            out[i.kind ?? ''] = (out[i.kind ?? ''] ?? 0) + 1;
            if (i.id && favorites.includes(i.id)) {
                out.favorites += 1;
            }
        }
        return out;
    }, [instruments, favorites]);

    // Visible rows in display order (the keyboard walks this list).
    const rows = useMemo<ISymbolRow[]>(() => {
        const q = query.trim().toLowerCase();
        const row = (group: ISymbolCategory, i: InstrumentModel): ISymbolRow => ({
            key: `${group}:${i.id}`, group, instrument: i, quote: quoteOf.get(i.id) ?? null,
        });
        const found = instruments
            .map((i) => ({i, score: matchScore(i, q)}))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .map((x) => x.i);
        const favs = found.filter((i) => i.id && favorites.includes(i.id));
        if (category === 'favorites') {
            return favs.map((i) => row('favorites', i));
        }
        if (category !== 'all') {
            return found.filter((i) => i.kind === category).map((i) => row(category, i));
        }
        const byKind = KINDS.flatMap((k) => found.filter((i) => i.kind === k).map((i) => row(k, i)));
        // While searching, a favourite shows once (in its category), not twice.
        return q ? byKind : [...favs.map((i) => row('favorites', i)), ...byKind];
    }, [instruments, quoteOf, favorites, query, category]);

    useEffect(() => {
        setActive(0);
    }, [query, category]);

    useEffect(() => {
        listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({block: 'nearest'});
    }, [active]);

    // Typed on the chart: the search starts with those letters and the caret after them at once
    // (not after the opening animation, or the next keys would be lost).
    useEffect(() => {
        if (open) {
            setQuery(initialQuery);
            const id = window.setTimeout(() => inputRef.current?.focus(), 0);
            return () => window.clearTimeout(id);
        }
        return undefined;
    }, [open, initialQuery]);

    const handleAfterOpen = useCallback((visible: boolean) => {
        if (visible) {
            inputRef.current?.focus();
        } else {
            setQuery('');
            setCategory('all');
        }
    }, []);

    const handleQuery = useCallback((e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value), []);
    const handleClear = useCallback(() => {
        setQuery('');
        inputRef.current?.focus();
    }, []);
    const needle = query.trim().toLowerCase();

    const handleChip = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        setCategory(e.currentTarget.dataset.category as ISymbolCategory);
        inputRef.current?.focus();
    }, []);

    const handlePick = useCallback((e: MouseEvent<HTMLElement>) => {
        const id = e.currentTarget.dataset.id;
        if (id) {
            onSelect(id);
        }
    }, [onSelect]);

    const handleHover = useCallback((e: MouseEvent<HTMLElement>) => {
        setActive(Number(e.currentTarget.dataset.index));
    }, []);

    const handleStar = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        const id = e.currentTarget.dataset.id;
        if (id) {
            onToggleFavorite(id);
        }
    }, [onToggleFavorite]);

    const handleKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((a) => (rows.length ? (a + step + rows.length) % rows.length : 0));
        } else if (e.key === 'Enter') {
            const id = rows[active]?.instrument.id;
            if (id) {
                e.preventDefault();
                onSelect(id);
            }
        }
    }, [rows, active, onSelect]);

    const renderRow = (r: ISymbolRow, index: number) => {
        const i = r.instrument;
        const id = i.id ?? '';
        const fav = favorites.includes(id);
        const q: QuoteModel | null = r.quote;
        const pct = q?.changePct ?? null;
        return (
            <div key={r.key} role='option' aria-selected={index === active} data-index={index} data-id={id}
                 className={classNames(classes.row, {[classes.rowActive]: index === active, [classes.rowCurrent]: id === currentId})}
                 onClick={handlePick} onMouseMove={handleHover}>
                <SymbolLogo id={id} size={28} className={classes.badge}/>
                <span className={classes.names}>
                    <span className={classes.symbol}>{highlight(symbolOf(i), needle, classes.match)}</span>
                    <span className={classes.name}
                          title={i.partners.length ? `SMT: ${i.partners.map((p) => p.name ?? p.instrument).join(' · ')}` : undefined}>
                        {highlight(i.label ?? '', needle, classes.match)}
                        {i.kind ? <span className={classes.kind}>{translate(`symbol_cat_${i.kind}`)}</span> : null}
                    </span>
                </span>
                {q?.price !== null && q?.price !== undefined
                    ? <span className={classes.price}>{formatPrice(q.price)}</span>
                    : <span className={classes.noData}>{translate('symbol_no_data')}</span>}
                <span className={classNames(classes.change, {[classes.up]: (pct ?? 0) > 0, [classes.down]: (pct ?? 0) < 0})}>
                    {pct === null ? '—' : formatChange(pct)}
                </span>
                <span className={classes.exchange}>{exchangeOf(i)}</span>
                <button type='button' data-id={id} onClick={handleStar}
                        className={classNames(classes.star, {[classes.starOn]: fav})}
                        aria-pressed={fav} aria-label={translate(fav ? 'symbol_unfavorite' : 'symbol_favorite')}>
                    <StarIcon size={17} filled={fav}/>
                </button>
            </div>
        );
    };

    // Group titles between rows of a new group.
    const body: JSX.Element[] = [];
    rows.forEach((r, index) => {
        if (index === 0 || rows[index - 1].group !== r.group) {
            const n = rows.filter((x) => x.group === r.group).length;
            body.push(
                <div key={`title:${r.group}`} className={classes.groupTitle}>
                    <span>{translate(`symbol_cat_${r.group}`)}</span>
                    <span>{n}</span>
                </div>,
            );
        }
        body.push(renderRow(r, index));
    });

    return (
        <Modal open={open} onCancel={onClose} footer={null} width={840} style={{top: 90}} closable={false}
               styles={{mask: {background: 'transparent'}}}
               className={classes.modal} afterOpenChange={handleAfterOpen} aria-label={translate('symbol_search')}>
            <div onKeyDown={handleKeyDown}>
                <div className={classes.searchWrap}>
                    <label className={classes.search}>
                        <SearchIcon size={24} stroke={1.3}/>
                        <input ref={inputRef} value={query} onChange={handleQuery} spellCheck={false}
                               placeholder={translate('symbol_search_placeholder')}
                               aria-label={translate('symbol_search')} aria-controls='symbol-search-list'/>
                        {query ? (
                            <button type='button' className={classes.clear} onClick={handleClear}>
                                {translate('symbol_clear')}
                            </button>
                        ) : null}
                    </label>
                </div>
                <div className={classes.chips} role='tablist'>
                    {CHIPS.filter((c) => c === 'all' || c === 'favorites' || counts[c]).map((c) => (
                        <button key={c} type='button' role='tab' aria-selected={category === c} data-category={c}
                                className={classNames(classes.chip, {[classes.chipActive]: category === c})}
                                onClick={handleChip}>
                            {c === 'favorites' ? <StarIcon size={13} filled={category === c}/> : null}
                            {translate(`symbol_cat_${c}`)}
                            <span className={classes.chipCount}>{counts[c] ?? 0}</span>
                        </button>
                    ))}
                </div>
                <div id='symbol-search-list' ref={listRef} className={classes.list} role='listbox'>
                    {rows.length ? body : (
                        <div className={classes.empty}>
                            {translate(category === 'favorites' && !query ? 'symbol_no_favorites' : 'symbol_no_results')}
                        </div>
                    )}
                </div>
            </div>
        </Modal>
    );
}

export default SymbolSearchComponent;
