import classNames from 'classnames';
import {useStore} from 'store/store.config';
import {formatTime} from 'core/helpers/time-zone';
import {formatPercent, formatPrice, formatVolume} from 'core/helpers/price-format';
import useLocalization from 'assets/lang';
import {useOhlcLegendStyles} from './ohlc-legend.style';
import {IOhlcLegend} from './ohlc-legend';

function OhlcLegendComponent({bar, previousClose, precision, timeZone, notes = []}: IOhlcLegend) {

    const translate = useLocalization();
    const classes = useOhlcLegendStyles();
    const lang = useStore('lang');

    if (!bar) {
        return null;
    }

    const up = bar.close >= bar.open;
    const tone = up ? classes.up : classes.down;
    const change = previousClose ? ((bar.close - previousClose) / previousClose) * 100 : null;

    return (
        <div className={classes.legend} aria-live='off'>
            <span className={classes.time}>{formatTime(bar.time, timeZone, lang)}</span>
            <span className={classes.item}><span className={classes.key}>O</span><span className={tone}>{formatPrice(bar.open, precision)}</span></span>
            <span className={classes.item}><span className={classes.key}>H</span><span className={tone}>{formatPrice(bar.high, precision)}</span></span>
            <span className={classes.item}><span className={classes.key}>L</span><span className={tone}>{formatPrice(bar.low, precision)}</span></span>
            <span className={classes.item}><span className={classes.key}>C</span><span className={tone}>{formatPrice(bar.close, precision)}</span></span>
            <span className={classNames(classes.item, change !== null && change < 0 ? classes.down : classes.up)}>
                {formatPercent(change)}
            </span>
            <span className={classes.item}><span className={classes.key}>V</span>{formatVolume(bar.volume)}</span>
            {!bar.complete ? <span className={classes.forming}>{translate('forming_bar')}</span> : null}
            {notes.map((note, i) => <span key={i} className={classes.note}>{note}</span>)}
        </div>
    );
}

export default OhlcLegendComponent;
