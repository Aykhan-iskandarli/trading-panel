import {MouseEvent, useCallback, useState} from 'react';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import ChevronDownIcon from 'assets/images/icons/chevron-down.icon';
import {useIntervalMenuStyles} from './interval-menu.style';
import {IIntervalMenu} from './interval-menu';

const COLLAPSED_KEY = 'zen.tfCollapsed';

// The sections, as on TradingView: seconds, minutes, hours, days.
const GROUPS: {key: string; test: RegExp}[] = [
    {key: 'tf_group_seconds', test: /^S\d+$/},
    {key: 'tf_group_minutes', test: /^M\d+$/},
    {key: 'tf_group_hours', test: /^H\d+$/},
    {key: 'tf_group_days', test: /^(D|W|MN\d+)$/},
];

// "15 seconds", "4 hours", "1 day".
export const tfName = (tf: string, translate: (key: string) => string): string => {
    const n = Number(tf.replace(/^\D+/, '')) || 1;
    const unit = tf.startsWith('MN') ? 'mo' : tf[0] === 'S' ? 's' : tf[0] === 'M' ? 'm' : tf[0] === 'H' ? 'h' : tf[0] === 'D' ? 'd' : 'w';
    return `${n} ${translate(`interval_${unit}${n === 1 ? '1' : 'n'}`)}`;
};

const readCollapsed = (): string[] => {
    try {
        const saved = JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? '[]');
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
};

// Star (filled: the interval is in the toolbar row).
const Star = ({filled}: {filled: boolean}) => (
    <svg width='18' height='18' viewBox='0 0 18 18' aria-hidden='true'>
        <path d='M9 2.2l2.05 4.3 4.7.6-3.45 3.25.87 4.65L9 12.75 4.83 15l.87-4.65L2.25 7.1l4.7-.6z'
              fill={filled ? 'currentColor' : 'none'} stroke='currentColor' strokeWidth='1.1' strokeLinejoin='round'/>
    </svg>
);

function IntervalMenuComponent({timeframes, available, current, favorites, onPick, onToggleFavorite, touch = false}: IIntervalMenu) {

    const translate = useLocalization();
    const classes = useIntervalMenuStyles();
    const [collapsed, setCollapsed] = useState<string[]>(readCollapsed);

    const handleFold = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        const key = e.currentTarget.dataset.group ?? '';
        setCollapsed((list) => {
            const next = list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
            localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
            return next;
        });
    }, []);

    const handlePick = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        onPick(e.currentTarget.value);
    }, [onPick]);

    const handleStar = useCallback((e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        onToggleFavorite(e.currentTarget.value);
    }, [onToggleFavorite]);

    return (
        <div className={classNames(classes.menu, {[classes.touch]: touch})} role='menu' aria-label={translate('tf_all')}>
            {GROUPS.map((g) => {
                const list = timeframes.filter((tf) => g.test.test(tf));
                if (!list.length) {
                    return null;
                }
                const open = !collapsed.includes(g.key);
                return (
                    <div key={g.key} className={classes.section}>
                        <button type='button' className={classes.head} data-group={g.key} aria-expanded={open}
                                onClick={handleFold}>
                            {translate(g.key)}
                            <ChevronDownIcon size={14} className={classNames(classes.chevron, {[classes.chevronOpen]: open})}/>
                        </button>
                        {open ? list.map((tf) => {
                            const ok = available.includes(tf);
                            const fav = favorites.includes(tf);
                            const name = tfName(tf, translate);
                            return (
                                <div key={tf} className={classNames(classes.row, {[classes.rowOn]: tf === current, [classes.rowOff]: !ok})}>
                                    <button type='button' role='menuitemradio' aria-checked={tf === current} value={tf}
                                            className={classes.pick} disabled={!ok} onClick={handlePick}
                                            title={ok ? undefined : translate('tf_unavailable')}>
                                        {name}
                                    </button>
                                    <button type='button' value={tf} className={classNames(classes.star, {[classes.starOn]: fav})}
                                            aria-pressed={fav} onClick={handleStar}
                                            aria-label={`${translate(fav ? 'tf_fav_remove' : 'tf_fav_add')}: ${name}`}>
                                        <Star filled={fav}/>
                                    </button>
                                </div>
                            );
                        }) : null}
                    </div>
                );
            })}
        </div>
    );
}

export default IntervalMenuComponent;
