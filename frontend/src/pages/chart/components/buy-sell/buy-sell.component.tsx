import {MouseEvent} from 'react';
import {Dropdown} from 'antd';
import classNames from 'classnames';
import {formatPrice} from 'core/helpers/price-format';
import useLocalization from 'assets/lang';
import {useBuySellStyles} from './buy-sell.style';
import {IBuySell} from './buy-sell';

// TradingView's price split: the fractional pip (last digit) small and raised when there are 3+ decimals.
const priceParts = (price: number | null, precision: number): [string, string] => {
    if (price === null) {
        return ['—', ''];
    }
    const text = formatPrice(price, precision);
    return precision >= 3 ? [text.slice(0, -1), text.slice(-1)] : [text, ''];
};

// SELL [spread] BUY under the chart legend, as on TradingView: a click opens the order ticket.
function BuySellComponent({price, precision, disabled, onSell, onBuy, onHide, onSettings}: IBuySell) {

    const translate = useLocalization();
    const classes = useBuySellStyles();
    const [main, pip] = priceParts(price, precision);
    const value = <span>{main}{pip ? <sup>{pip}</sup> : null}</span>;

    // TradingView: right-click on the buttons offers to hide them or open the Trading settings.
    const menu = {
        items: [
            ...(onSettings ? [{key: 'settings', label: translate('buy_sell_settings'), onClick: onSettings}] : []),
            ...(onHide ? [{key: 'hide', label: translate('buy_sell_hide'), onClick: onHide}] : []),
        ],
    };
    const stopMenu = (e: MouseEvent) => e.preventDefault();

    return (
        <Dropdown menu={menu} trigger={['contextMenu']} disabled={!menu.items.length}>
        <div className={classes.row} onContextMenu={stopMenu}>
            <button type='button' className={classNames(classes.button, classes.sell)} onClick={onSell} disabled={disabled}
                    title={translate('paper_sell')}>
                {value}
                <span className={classes.side}>{translate('paper_sell')}</span>
            </button>
            <span className={classes.spread} title={translate('paper_spread')}>{(0).toFixed(1)}</span>
            <button type='button' className={classNames(classes.button, classes.buy)} onClick={onBuy} disabled={disabled}
                    title={translate('paper_buy')}>
                {value}
                <span className={classes.side}>{translate('paper_buy')}</span>
            </button>
        </div>
        </Dropdown>
    );
}

export default BuySellComponent;
