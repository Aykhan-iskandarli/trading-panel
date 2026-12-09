import classNames from 'classnames';
import {formatPercent, formatPrice, formatVolume} from 'core/helpers/price-format';
import useLocalization from 'assets/lang';
import {useOhlcLegendStyles} from './ohlc-legend.style';
import {IOhlcLegend} from './ohlc-legend';

// One line over the chart's top left, as on TradingView: Gold · 1h · OANDA ●  O H L C  change  V.
const ALL = {title: true, ohlc: true, change: true, volume: true, indicators: true};

function OhlcLegendComponent({bar, previousClose, precision, head, extra, actions, notes = [], show = ALL}: IOhlcLegend) {

    const translate = useLocalization();
    const classes = useOhlcLegendStyles();

    if (!bar && !head) {
        return null;
    }

    const up = bar ? bar.close >= bar.open : true;
    const tone = up ? classes.up : classes.down;
    const change = bar && previousClose ? ((bar.close - previousClose) / previousClose) * 100 : null;
    const diff = bar && previousClose ? bar.close - previousClose : null;

    return (
        <div className={classes.legend} aria-live='off'>
            {head && show.title ? <span className={classes.head}>{head}</span> : null}
            {bar
                ? (
                    <>
                        {show.ohlc ? (
                            <>
                        <span className={classes.item}><span className={classes.key}>O</span><span className={tone}>{formatPrice(bar.open, precision)}</span></span>
                        <span className={classes.item}><span className={classes.key}>H</span><span className={tone}>{formatPrice(bar.high, precision)}</span></span>
                        <span className={classes.item}><span className={classes.key}>L</span><span className={tone}>{formatPrice(bar.low, precision)}</span></span>
                        <span className={classes.item}><span className={classes.key}>C</span><span className={tone}>{formatPrice(bar.close, precision)}</span></span>
                            </>
                        ) : null}
                        {show.change ? (
                        <span className={classNames(classes.item, classes.change, change !== null && change < 0 ? classes.down : classes.up)}>
                            {diff !== null ? `${diff >= 0 ? '+' : ''}${formatPrice(diff, precision)} (${formatPercent(change)})` : formatPercent(change)}
                        </span>
                        ) : null}
                        {show.volume ? <span className={classNames(classes.item, classes.volume)}><span className={classes.key}>V</span>{formatVolume(bar.volume)}</span> : null}
                        {/* Always laid out, only hidden on a closed bar: the legend's lines (and the buttons under them)
                            must not move while the pointer crosses bars, or they jump under the pointer in a loop. */}
                        <span className={classes.forming} style={bar.complete ? {visibility: 'hidden'} : undefined}
                              aria-hidden={bar.complete}>
                            {translate('forming_bar')}
                        </span>
                    </>
                )
                : null}
            {notes.map((note, i) => <span key={i} className={classes.note}>{note}</span>)}
            {actions ? <div className={classes.extra}>{actions}</div> : null}
            {extra && show.indicators ? <div className={classes.extra}>{extra}</div> : null}
        </div>
    );
}

export default OhlcLegendComponent;
