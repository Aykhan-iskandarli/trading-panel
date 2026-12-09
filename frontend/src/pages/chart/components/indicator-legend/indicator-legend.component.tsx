import {Children, useCallback, useState} from 'react';
import classNames from 'classnames';
import {useIsMobile} from 'core/helpers/use-media';
import useLocalization from 'assets/lang';
import ChevronDownIcon from 'assets/images/icons/chevron-down.icon';
import {useIndicatorLegendStyles} from './indicator-legend.style';
import {IIndicatorLegend} from './indicator-legend';

const OPEN_KEY = 'zen.indLegendOpen';

// The indicator lines under the chart legend, as on TradingView, with the fold button (count when folded).
function IndicatorLegendComponent({count, children}: IIndicatorLegend) {

    const translate = useLocalization();
    const classes = useIndicatorLegendStyles();
    const mobile = useIsMobile();
    // Folded on a phone unless chosen otherwise (the lines would cover the small chart).
    const [open, setOpen] = useState(() => {
        const saved = localStorage.getItem(OPEN_KEY);
        return saved === null ? !mobile : saved === '1';
    });

    const handleFold = useCallback(() => {
        setOpen((v) => {
            localStorage.setItem(OPEN_KEY, v ? '0' : '1');
            return !v;
        });
    }, []);

    if (!count || !Children.count(children)) {
        return null;
    }
    return (
        <div className={classes.list}>
            {open ? children : null}
            <button type='button' className={classNames(classes.button, classes.fold)} onClick={handleFold}
                    aria-expanded={open} aria-label={translate(open ? 'ind_legend_fold' : 'ind_legend_unfold')}>
                <ChevronDownIcon size={14} className={classNames({[classes.up]: open})}/>
                {open ? null : <span>{count}</span>}
            </button>
        </div>
    );
}

export default IndicatorLegendComponent;
