import {ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import RefreshIcon from 'assets/images/icons/refresh.icon';
import ChevronDownIcon from 'assets/images/icons/chevron-down.icon';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import {IPaperOrderType, IPaperSide} from '../../models/paper-account.model';
import {fmtQty} from '../../helpers/paper';
import {useChartMenuStyles} from './chart-menu.style';
import {IChartMenu} from './chart-menu';

interface IItem {
    key: string;
    icon?: ReactNode;
    label: string;
    hint?: string;
    disabled?: boolean;
    onClick: () => void;
}

// TradingView's right click on the chart: view, price, orders at the price, drawings, settings.
function ChartMenuComponent({
    state, symbol, format, trade, drawings, drawing, indicator, onReset, onRemoveDrawings, onChartSettings, onClose,
}: IChartMenu) {

    const translate = useLocalization();
    const classes = useChartMenuStyles();
    const ref = useRef<HTMLDivElement>(null);
    const [pos, setPos] = useState({left: state.x, top: state.y});
    const {price, market} = state;

    useEffect(() => {
        const onDown = (e: MouseEvent) => {
            if (!ref.current?.contains(e.target as Node)) {
                onClose();
            }
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
            }
        };
        window.addEventListener('mousedown', onDown, true);
        window.addEventListener('keydown', onKey, true);
        window.addEventListener('wheel', onClose, true);
        ref.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
        return () => {
            window.removeEventListener('mousedown', onDown, true);
            window.removeEventListener('keydown', onKey, true);
            window.removeEventListener('wheel', onClose, true);
        };
    }, [onClose]);

    // Kept inside the chart: flipped left / up near the right / bottom edge, by the menu's real size.
    useLayoutEffect(() => {
        const menu = ref.current;
        const parent = menu?.parentElement;
        if (!menu || !parent) {
            return;
        }
        const {width, height} = menu.getBoundingClientRect();
        const box = parent.getBoundingClientRect();
        setPos({
            left: state.x + width > box.width ? Math.max(0, state.x - width) : state.x,
            top: state.y + height > box.height ? Math.max(0, box.height - height - 4) : state.y,
        });
    }, [state.x, state.y]);

    const run = useCallback((action: () => void) => () => {
        onClose();
        action();
    }, [onClose]);

    const handleCopy = useCallback(() => {
        void navigator.clipboard?.writeText(format(price));
    }, [format, price]);

    const groups: IItem[][] = drawing || indicator ? [] : [
        [{key: 'reset', icon: <RefreshIcon size={17}/>, label: translate('menu_reset'), hint: 'Alt + R', onClick: onReset}],
        [{key: 'copy', label: translate('menu_copy_price', {price: format(price)}), onClick: handleCopy}],
    ];
    // TradingView's indicator menu: favourites, (refresh), hide / remove, then the settings at the bottom.
    if (indicator) {
        groups.push(
            [
                ...(indicator.onFavorite ? [{key: 'i-fav', icon: <DrawingToolIcon name='star' size={20} stroke={1}/>,
                    label: translate(indicator.favorite ? 'ind_ctx_unfavorite' : 'ind_ctx_favorite'), onClick: indicator.onFavorite}] : []),
                ...(indicator.onRefresh ? [{key: 'i-refresh', icon: <RefreshIcon size={18}/>,
                    label: translate('zen_refresh'), onClick: indicator.onRefresh}] : []),
            ],
            [
                ...(indicator.onHide ? [{key: 'i-hide', icon: <DrawingToolIcon name='eye-off' size={20} stroke={1}/>,
                    label: translate('ind_hide'), onClick: indicator.onHide}] : []),
                ...(indicator.onRemove ? [{key: 'i-remove', icon: <DrawingToolIcon name='trash' size={20} stroke={1}/>,
                    label: translate('ind_remove'), hint: 'Del', onClick: indicator.onRemove}] : []),
            ],
            [{key: 'i-settings', icon: <DrawingToolIcon name='settings' size={20} stroke={1}/>,
                label: translate('draw_ctx_settings'), onClick: indicator.onSettings}],
        );
    } else if (drawing) {
        groups.push(
            [
                {key: 'd-settings', icon: <DrawingToolIcon name='settings' size={17}/>, label: translate('draw_ctx_settings'),
                    onClick: drawing.onSettings},
                ...(drawing.canTrade ? [{key: 'd-trade', icon: <DrawingToolIcon name='long' size={17}/>,
                    label: translate('draw_ctx_trade'), disabled: trade?.disabled, onClick: drawing.onTrade}] : []),
            ],
            [
                {key: 'd-clone', icon: <DrawingToolIcon name='rect' size={17}/>, label: translate('draw_ctx_clone'), hint: 'Ctrl + Drag',
                    onClick: drawing.onClone},
                {key: 'd-lock', icon: <DrawingToolIcon name={drawing.locked ? 'unlock' : 'lock'} size={17}/>,
                    label: translate(drawing.locked ? 'draw_ctx_unlock' : 'draw_ctx_lock'), onClick: drawing.onLock},
                {key: 'd-hide', icon: <DrawingToolIcon name='eye-off' size={17}/>, label: translate('draw_ctx_hide'),
                    onClick: drawing.onHide},
            ],
            [{key: 'd-remove', icon: <DrawingToolIcon name='trash' size={17}/>, label: translate('draw_ctx_remove'), hint: 'Del',
                onClick: drawing.onRemove}],
        );
    } else if (trade && market !== null) {
        // Below the market a buy waits as a limit and a sell as a stop; above it the other way round.
        const quick: [IPaperSide, IPaperOrderType][] = price < market
            ? [['buy', 'limit'], ['sell', 'stop']]       // TradingView lists the buy first
            : [['buy', 'stop'], ['sell', 'limit']];
        groups.push([
            ...quick.map(([side, type]) => ({
                key: `${side}-${type}`,
                icon: <ChevronDownIcon size={16} className={classNames(side === 'buy' ? classes.buy : classes.sell)}/>,
                label: translate('menu_order', {
                    side: translate(side === 'buy' ? 'paper_buy' : 'paper_sell'),
                    qty: fmtQty(trade.qty),
                    symbol,
                    price: format(price),
                    type: translate(`paper_type_${type}`),
                }),
                disabled: trade.disabled,
                onClick: () => trade.onOrder(side, type, price),
            })),
            {
                key: 'ticket',
                icon: <DrawingToolIcon name='long' size={17}/>,
                label: translate('menu_ticket', {symbol, price: format(price)}),
                disabled: trade.disabled,
                onClick: () => trade.onTicket(price < market ? 'buy' : 'sell', price),
            },
        ]);
    }
    if (!drawing && !indicator && drawings > 0) {
        groups.push([{
            key: 'drawings', icon: <DrawingToolIcon name='trash' size={17}/>,
            label: translate('menu_remove_drawings', {count: drawings}), onClick: onRemoveDrawings,
        }]);
    }
    const settings: IItem[] = [];
    if (onChartSettings) {
        settings.push({key: 'chart', icon: <DrawingToolIcon name='settings' size={17}/>, label: `${translate('chart_settings')}…`,
            onClick: onChartSettings});
    }
    if (!drawing && !indicator && settings.length) {
        groups.push(settings);
    }

    return (
        <div ref={ref} className={classes.menu} style={pos} role='menu' aria-label={translate('menu_chart')}
             onContextMenu={(e) => e.preventDefault()}>
            {groups.filter((group) => group.length).map((group, i) => (
                <div key={group[0].key} className={classNames({[classes.group]: i > 0})}>
                    {group.map((item) => (
                        <button key={item.key} type='button' role='menuitem' className={classes.item} disabled={item.disabled}
                                onClick={run(item.onClick)}>
                            <span className={classes.icon}>{item.icon}</span>
                            <span className={classes.label}>{item.label}</span>
                            {item.hint ? <span className={classes.hint}>{item.hint}</span> : null}
                        </button>
                    ))}
                </div>
            ))}
            {trade?.disabled ? <div className={classes.note}>{translate('paper_replay_wait')}</div> : null}
        </div>
    );
}

export default ChartMenuComponent;
