import {createUseStyles} from 'react-jss';
import {rem} from 'assets/styles/abstracts/functions';

export const useQtyInputStyles = createUseStyles({
    popup: {
        minWidth: `${rem(90)} !important`,
        '& .ant-select-item': {
            fontVariantNumeric: 'tabular-nums',
            textAlign: 'right',
        },
    },
}, {name: 'QtyInput'});
