import {ChangeEvent, ClipboardEvent, KeyboardEvent, useCallback, useEffect, useRef} from 'react';
import classNames from 'classnames';
import {useLoginScreenStyles} from './login-screen.style';
import {ICodeInput} from './auth-gate';

const LENGTH = 6;

// Six boxes for the emailed code. Typing moves on, Backspace goes back, a pasted or autofilled
// code ("one-time-code") fills every box at once; six digits submit by themselves.
function CodeInputComponent({value, onChange, onComplete, invalid, disabled, label}: ICodeInput) {
    const classes = useLoginScreenStyles();
    const refs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        refs.current[0]?.focus();
    }, []);

    const apply = useCallback((digits: string, from: number) => {
        const chars = value.padEnd(LENGTH, ' ').split('');
        digits.replace(/\D/g, '').split('').forEach((d, i) => {
            if (from + i < LENGTH) chars[from + i] = d;
        });
        const next = chars.join('').replace(/ /g, '').slice(0, LENGTH);
        onChange(next);
        refs.current[Math.min(from + digits.length, LENGTH - 1)]?.focus();
        if (next.length === LENGTH) onComplete(next);
    }, [value, onChange, onComplete]);

    const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
        const i = Number(e.currentTarget.dataset.i);
        const digits = e.currentTarget.value.replace(/\D/g, '');
        if (!digits) {
            onChange(value.slice(0, i) + value.slice(i + 1));
            return;
        }
        apply(digits.length > 1 ? digits : digits.slice(-1), digits.length > 1 ? 0 : i);
    }, [apply, onChange, value]);

    const handleKey = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
        const i = Number(e.currentTarget.dataset.i);
        if (e.key === 'Backspace' && !value[i] && i > 0) {
            onChange(value.slice(0, i - 1));
            refs.current[i - 1]?.focus();
            e.preventDefault();
        } else if (e.key === 'ArrowLeft' && i > 0) {
            refs.current[i - 1]?.focus();
        } else if (e.key === 'ArrowRight' && i < LENGTH - 1) {
            refs.current[i + 1]?.focus();
        }
    }, [value, onChange]);

    const handlePaste = useCallback((e: ClipboardEvent<HTMLInputElement>) => {
        const digits = e.clipboardData.getData('text').replace(/\D/g, '');
        if (digits) {
            e.preventDefault();
            apply(digits, 0);
        }
    }, [apply]);

    return (
        <div className={classes.code} role='group' aria-label={label}>
            {Array.from({length: LENGTH}, (_, i) => (
                <input
                    key={i}
                    ref={(el) => {
                        refs.current[i] = el;
                    }}
                    data-i={i}
                    className={classNames(classes.codeBox, {[classes.codeBoxBad]: invalid, [classes.codeBoxOn]: !!value[i]})}
                    value={value[i] ?? ''}
                    inputMode='numeric'
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    maxLength={i === 0 ? LENGTH : 1}
                    aria-label={`${label} ${i + 1}`}
                    aria-invalid={invalid}
                    disabled={disabled}
                    onChange={handleChange}
                    onKeyDown={handleKey}
                    onPaste={handlePaste}
                />
            ))}
        </div>
    );
}

export default CodeInputComponent;
