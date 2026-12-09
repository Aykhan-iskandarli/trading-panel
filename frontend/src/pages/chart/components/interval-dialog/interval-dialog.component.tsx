import {ChangeEvent, KeyboardEvent, useCallback, useEffect, useRef, useState} from 'react';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import {tfName} from '../interval-menu/interval-menu.component';
import {useIntervalDialogStyles} from './interval-dialog.style';
import {IIntervalDialog} from './interval-dialog';

const UNIT_MINUTES: Record<string, number> = {'': 1, m: 1, h: 60, d: 1440, w: 10080};

// TradingView's interval syntax: "5" = 5 minutes, "1h" / "60" = 1 hour, "d" / "1d" = 1 day, "w" = 1 week,
// "15s" = 15 seconds.
export const parseInterval = (text: string): string | null => {
    const match = text.trim().toLowerCase().match(/^(\d*)\s*([smhdw]?)$/);
    if (!match || (!match[1] && !match[2])) {
        return null;
    }
    if (match[2] === 's') {
        const n = Number(match[1] || 1);
        return n % 60 === 0 ? `M${n / 60}` : `S${n}`;
    }
    const minutes = Number(match[1] || 1) * UNIT_MINUTES[match[2]];
    if (!minutes) {
        return null;
    }
    if (minutes % 10080 === 0) {
        return minutes === 10080 ? 'W' : null;
    }
    if (minutes % 1440 === 0) {
        return minutes === 1440 ? 'D' : null;
    }
    return minutes % 60 === 0 ? `H${minutes / 60}` : `M${minutes}`;
};

function IntervalDialogComponent({open, initial, timeframes, onApply, onClose}: IIntervalDialog) {

    const translate = useLocalization();
    const classes = useIntervalDialogStyles();
    const [value, setValue] = useState(initial);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (open) {
            setValue(initial);
            inputRef.current?.focus();
        }
    }, [open, initial]);

    const tf = parseInterval(value);
    const ok = tf !== null && timeframes.includes(tf);

    const describe = (code: string) => tfName(code, translate);

    const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => setValue(e.target.value), []);

    const handleKey = useCallback(
        (e: KeyboardEvent<HTMLInputElement>) => {
            e.stopPropagation();
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (ok && tf) {
                    onApply(tf);
                }
                onClose();
            }
        },
        [ok, tf, onApply, onClose],
    );

    if (!open) {
        return null;
    }
    return (
        <div className={classes.box} role='dialog' aria-label={translate('interval_change')}>
            <span className={classes.title}>{translate('interval_change')}</span>
            <input ref={inputRef} className={classes.input} value={value} onChange={handleChange} onKeyDown={handleKey}
                   onBlur={onClose} spellCheck={false} autoComplete='off' aria-label={translate('interval_change')}/>
            <span className={classNames(classes.hint, {[classes.invalid]: !ok && value.trim() !== ''})} aria-live='polite'>
                {ok && tf ? describe(tf) : value.trim() ? translate('interval_na') : '\u00a0'}
            </span>
        </div>
    );
}

export default IntervalDialogComponent;
