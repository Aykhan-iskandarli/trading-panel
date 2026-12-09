import {useCallback, useMemo} from 'react';
import {AutoComplete, Input} from 'antd';
import {fmtQty, qtyPresets} from '../../helpers/paper';
import {useQtyInputStyles} from './qty-input.style';
import {IQtyInput} from './qty-input';

// TradingView's quantity field: type any size, or pick one of the usual sizes from the list under it.
function QtyInputComponent({
    value, lotSize, onChange, onPick, onKeyDown, onBlur, suffix, size = 'middle', autoFocus, openList, className, ariaLabel,
}: IQtyInput) {

    const classes = useQtyInputStyles();
    const options = useMemo(
        () => qtyPresets(lotSize).map((q) => ({value: String(q), label: fmtQty(q)})),
        [lotSize],
    );

    const handleChange = useCallback((text: string) => onChange(text.replace(/[^0-9.,]/g, '')), [onChange]);
    const handleSelect = useCallback((text: string) => {
        onChange(text);
        onPick?.(text);
    }, [onChange, onPick]);

    return (
        <AutoComplete value={value} options={options} onChange={handleChange} onSelect={handleSelect}
                      defaultOpen={openList ?? autoFocus} popupMatchSelectWidth={false} classNames={{popup: {root: classes.popup}}}
                      className={className}>
            <Input autoFocus={autoFocus} size={size} inputMode='decimal' suffix={suffix} aria-label={ariaLabel}
                   onFocus={(e) => e.currentTarget.select()} onKeyDown={onKeyDown} onBlur={onBlur}/>
        </AutoComplete>
    );
}

export default QtyInputComponent;
