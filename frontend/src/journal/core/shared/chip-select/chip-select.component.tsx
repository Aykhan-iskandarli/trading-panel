import {useCallback} from 'react';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {IChipSelect} from './chip-select';
import './chip-select.style.scss';

// Seçilə bilən "chip"lər. Seçilmiş chip-ə yenidən basanda seçim ləğv olunur —
// AntD Segmented-dən fərqli olaraq "heç nə seçilməyib" vəziyyəti dürüst görünür.
// Form.Item ilə birbaşa işləyir (value / onChange).
function ChipSelectComponent<T extends string>({options, value, onChange, ariaLabel, fill}: IChipSelect<T>) {

    const handleClick = useCallback(
        (next: T) => {
            onChange?.(next === value ? null : next);
        },
        [onChange, value],
    );

    return (
        <div className={classNames({'chip-select': true, 'chip-select--fill': !!fill})} role='radiogroup' aria-label={ariaLabel}>
            {options.map((option) => {
                const selected = option.value === value;
                const classes = classNames({
                    'chip-select__chip': true,
                    'chip-select__chip--selected': selected,
                    [`chip-select__chip--${option.tone}`]: !!option.tone,
                });
                return (
                    <motion.button
                        key={option.value}
                        type='button'
                        role='radio'
                        aria-checked={selected}
                        className={classes}
                        onClick={() => handleClick(option.value)}
                        whileTap={{scale: 0.94}}
                    >
                        {option.label}
                    </motion.button>
                );
            })}
        </div>
    );
}

export default ChipSelectComponent;
