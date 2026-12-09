import {useCallback} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import {IChipSequence} from './chip-select';
import './chip-select.style.scss';

// Çoxlu seçim, amma sıra vacibdir: hər chip seçilmə nömrəsini göstərir (1 → 2 → 3).
// Seçilmişə yenidən basanda sıradan çıxır. Form.Item ilə işləyir (value / onChange).
function ChipSequenceComponent({options, value, onChange, ariaLabel}: IChipSequence) {

    const selected = value ?? [];

    const handleClick = useCallback(
        (option: string) => {
            onChange?.(selected.includes(option)
                ? selected.filter((i) => i !== option)
                : [...selected, option]);
        },
        [onChange, selected],
    );

    return (
        <div className='chip-select' role='group' aria-label={ariaLabel}>
            {options.map((option) => {
                const order = selected.indexOf(option);
                const classes = classNames({
                    'chip-select__chip': true,
                    'chip-select__chip--selected': order !== -1,
                });
                return (
                    <motion.button
                        key={option}
                        type='button'
                        aria-pressed={order !== -1}
                        className={classes}
                        onClick={() => handleClick(option)}
                        whileTap={{scale: 0.94}}
                        layout
                    >
                        <AnimatePresence>
                            {order !== -1
                                ? (
                                    <motion.span
                                        className='chip-select__order'
                                        initial={{scale: 0}}
                                        animate={{scale: 1}}
                                        exit={{scale: 0}}
                                    >
                                        {order + 1}
                                    </motion.span>
                                )
                                : null
                            }
                        </AnimatePresence>
                        {option}
                    </motion.button>
                );
            })}
        </div>
    );
}

export default ChipSequenceComponent;
