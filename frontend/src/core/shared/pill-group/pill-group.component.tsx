import {MouseEvent, useCallback} from 'react';
import {Tooltip} from 'antd';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {usePillGroupStyles} from './pill-group.style';
import {IPillGroup} from './pill-group';

// Segmented single choice with a highlight that slides to the selected option.
function PillGroupComponent({options, value, onChange, layoutId, ariaLabel, mono}: IPillGroup) {

    const classes = usePillGroupStyles();

    const handleClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const {value: picked, disabled} = event.currentTarget.dataset;
            if (picked !== undefined && disabled !== 'true' && picked !== value) {
                onChange(picked);
            }
        },
        [onChange, value],
    );

    return (
        <div className={classes.group} role='radiogroup' aria-label={ariaLabel}>
            {options.map((option) => {
                const selected = option.value === value;
                const button = (
                    <button
                        key={option.value}
                        type='button'
                        role='radio'
                        aria-checked={selected}
                        aria-disabled={option.disabled || undefined}
                        data-value={option.value}
                        data-disabled={option.disabled ? 'true' : 'false'}
                        className={classNames(classes.pill, {
                            [classes.mono]: mono,
                            [classes.selected]: selected,
                            [classes.disabled]: option.disabled,
                        })}
                        onClick={handleClick}
                    >
                        {selected
                            ? <motion.span layoutId={layoutId} className={classes.highlight}
                                           transition={{type: 'spring', stiffness: 500, damping: 38}}/>
                            : null}
                        <span className={classes.label}>{option.label}</span>
                    </button>
                );
                return option.tooltip
                    ? <Tooltip key={option.value} title={option.tooltip}>{button}</Tooltip>
                    : button;
            })}
        </div>
    );
}

export default PillGroupComponent;
