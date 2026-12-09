import {ChangeEvent, KeyboardEvent, MouseEvent, useCallback, useMemo, useRef, useState} from 'react';
import {Modal} from 'antd';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import SearchIcon from 'assets/images/icons/search.icon';
import StarIcon from 'assets/images/icons/star.icon';
import UsersIcon from 'assets/images/icons/users.icon';
import PulseIcon from 'assets/images/icons/pulse.icon';
import {TECHNICALS} from '../../helpers/technicals/catalog';
import {useIndicatorsDialogStyles} from './indicators-dialog.style';
import {IIndicatorSection, IIndicatorsDialog} from './indicators-dialog';

interface IEntry {
    id: string;
    name: string;
    author: string | null;
}

const ZEN_ENTRY: IEntry = {id: 'zen', name: 'ZEN Indicator', author: 'ZEN'};
const BUILT_IN: IEntry[] = TECHNICALS.filter((d) => !d.author).map((d) => ({id: d.id, name: d.name, author: null}))
    .sort((a, b) => a.name.localeCompare(b.name));
// Own versions of the popular community ideas (smart money concepts, sessions, sweeps ...).
const COMMUNITY: IEntry[] = TECHNICALS.filter((d) => d.author).map((d) => ({id: d.id, name: d.name, author: d.author ?? null}));
const ALL: IEntry[] = [ZEN_ENTRY, ...COMMUNITY, ...BUILT_IN];

// TradingView's "Indicators, metrics and strategies": favourites, own scripts and the built-in
// technicals; a click adds the indicator to the chart (the window stays open, as there).
function IndicatorsDialogComponent({open, favorites, zenOn, zenLocked, counts, onAdd, onToggleFavorite, onClose}: IIndicatorsDialog) {

    const translate = useLocalization();
    const classes = useIndicatorsDialogStyles();
    const [query, setQuery] = useState('');
    const [section, setSection] = useState<IIndicatorSection>(favorites.length ? 'favorites' : 'technicals');
    const inputRef = useRef<HTMLInputElement>(null);

    const rows = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (q) {
            return ALL.filter((e) => e.name.toLowerCase().includes(q) || e.id.includes(q));
        }
        if (section === 'favorites') {
            return ALL.filter((e) => favorites.includes(e.id));
        }
        return section === 'mine' ? [ZEN_ENTRY] : section === 'community' ? COMMUNITY : BUILT_IN;
    }, [query, section, favorites]);

    const handleQuery = useCallback((e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value), []);
    const handleSection = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        setSection(e.currentTarget.dataset.section as IIndicatorSection);
        setQuery('');
    }, []);
    const locked = useCallback((id: string) => id === 'zen' && !!zenLocked, [zenLocked]);
    const handleAdd = useCallback((e: MouseEvent<HTMLDivElement>) => {
        const id = e.currentTarget.dataset.id as string;
        if (!locked(id)) {
            onAdd(id);
        }
    }, [onAdd, locked]);
    const handleKey = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
        const id = e.currentTarget.dataset.id as string;
        if ((e.key === 'Enter' || e.key === ' ') && !locked(id)) {
            e.preventDefault();
            onAdd(id);
        }
    }, [onAdd, locked]);
    const handleStar = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        onToggleFavorite(e.currentTarget.dataset.id as string);
    }, [onToggleFavorite]);
    const handleAfterOpen = useCallback((visible: boolean) => {
        if (visible) {
            inputRef.current?.focus();
        }
    }, []);

    const navItem = (id: IIndicatorSection, icon: JSX.Element) => (
        <button type='button' data-section={id} onClick={handleSection} aria-pressed={section === id && !query}
                className={classNames(classes.navItem, {[classes.navActive]: section === id && !query})}>
            {icon}
            {translate(`indd_${id}`)}
        </button>
    );

    const onChart = (id: string) => (id === 'zen' ? Number(zenOn) : counts[id] ?? 0);

    return (
        <Modal open={open} onCancel={onClose} footer={null} width={840} style={{top: 111}}
               styles={{mask: {background: 'transparent'}}}
               className={classes.modal} afterOpenChange={handleAfterOpen} title={translate('indd_title')}
               aria-label={translate('indd_title')}>
            <label className={classes.search}>
                <SearchIcon size={20} stroke={1.4}/>
                <input ref={inputRef} value={query} onChange={handleQuery} spellCheck={false}
                       placeholder={translate('indd_search')} aria-label={translate('indd_search')}/>
            </label>
            <div className={classes.body}>
                <nav className={classes.nav} aria-label={translate('indd_title')}>
                    <div className={classes.navTitle}>{translate('indd_personal')}</div>
                    {navItem('favorites', <StarIcon size={20} stroke={1.4}/>)}
                    {navItem('mine', <UsersIcon size={20} stroke={1.4}/>)}
                    <div className={classes.navTitle}>{translate('indd_built_in')}</div>
                    {navItem('technicals', <PulseIcon size={20} stroke={1.4}/>)}
                    <div className={classes.navTitle}>{translate('indd_community_title')}</div>
                    {navItem('community', <UsersIcon size={20} stroke={1.4}/>)}
                </nav>
                <div className={classes.list} role='list'>
                    <div className={classes.head}>
                        <span/>
                        <span>{translate('indd_name')}</span>
                        <span>{translate('indd_author')}</span>
                    </div>
                    {rows.length
                        ? rows.map((e) => {
                            const fav = favorites.includes(e.id);
                            const n = onChart(e.id);
                            return (
                                <div key={e.id} role='listitem' tabIndex={0} data-id={e.id}
                                     className={classNames(classes.row, {[classes.rowLocked]: locked(e.id)})}
                                     aria-disabled={locked(e.id) || undefined}
                                     onClick={handleAdd} onKeyDown={handleKey}
                                     title={translate(locked(e.id) ? 'vip_only_hint' : 'indd_add')}>
                                    <button type='button' data-id={e.id} onClick={handleStar}
                                            className={classNames(classes.star, {[classes.starOn]: fav})} aria-pressed={fav}
                                            aria-label={translate(fav ? 'indd_unfavorite' : 'indd_favorite')}>
                                        <StarIcon size={16} filled={fav}/>
                                    </button>
                                    <span className={classes.name}>
                                        {e.name}
                                        {n ? <span className={classes.count}>{n}</span> : null}
                                        {locked(e.id) ? <span className={classes.vip}>{translate('vip_badge')}</span> : null}
                                    </span>
                                    <span className={classes.author}>{e.author ?? ''}</span>
                                </div>
                            );
                        })
                        : (
                            <div className={classes.empty}>
                                {translate(section === 'favorites' && !query ? 'indd_no_favorites' : 'indd_no_results')}
                            </div>
                        )}
                </div>
            </div>
        </Modal>
    );
}

export default IndicatorsDialogComponent;
