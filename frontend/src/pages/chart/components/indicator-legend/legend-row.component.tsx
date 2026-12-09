import {ReactNode} from 'react';
import {Dropdown, MenuProps, Tooltip} from 'antd';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import DrawingToolIcon from 'assets/images/icons/drawing-tool.icon';
import RefreshIcon from 'assets/images/icons/refresh.icon';
import {useIndicatorLegendStyles} from './indicator-legend.style';
import {ILegendRow} from './indicator-legend';

// One indicator line of the legend, as on TradingView: its title and values; on hover the eye,
// the gear, (refresh) and the cross that removes it.
function LegendRowComponent({
    title, values, hidden, alert, tip, refreshing, tour, onToggle, onSettings, onRemove, onRefresh,
}: ILegendRow) {

    const translate = useLocalization();
    const classes = useIndicatorLegendStyles();
    const name: ReactNode = <span className={classNames(classes.name, {[classes.alert]: alert})}>{title}</span>;
    // TradingView's "more" (…): the row's actions again, as a list.
    const more: MenuProps = {
        items: [
            {key: 'settings', label: translate('ind_settings'), onClick: onSettings},
            {key: 'toggle', label: translate(hidden ? 'ind_show' : 'ind_hide'), onClick: onToggle},
            ...(onRefresh ? [{key: 'refresh', label: translate('zen_refresh'), onClick: onRefresh}] : []),
            ...(onRemove ? [{type: 'divider' as const}, {key: 'remove', label: translate('ind_remove'), onClick: onRemove}] : []),
        ],
    };

    return (
        <div className={classNames(classes.row, {[classes.off]: hidden})} data-tour={tour}>
            {tip ? <Tooltip title={tip} placement='bottomLeft' mouseEnterDelay={0.5}>{name}</Tooltip> : name}
            {!hidden && values?.length
                ? (
                    <span className={classes.values}>
                        {values.map((v, i) => <span key={i} style={{color: v.color}}>{v.text}</span>)}
                    </span>
                )
                : null}
            <span className={classes.actions}>
                <button type='button' className={classes.button} onClick={onToggle} aria-pressed={hidden}
                        aria-label={`${translate(hidden ? 'ind_show' : 'ind_hide')}: ${title}`}
                        title={translate(hidden ? 'ind_show' : 'ind_hide')}>
                    <DrawingToolIcon name={hidden ? 'eye-off' : 'eye'} size={18} stroke={1}/>
                </button>
                <button type='button' className={classes.button} onClick={onSettings}
                        aria-label={`${translate('ind_settings')}: ${title}`} title={translate('ind_settings')}>
                    <DrawingToolIcon name='settings' size={18} stroke={1}/>
                </button>
                {onRefresh
                    ? (
                        <button type='button' className={classes.button} onClick={onRefresh} disabled={refreshing}
                                aria-label={translate('zen_refresh')} title={translate('zen_refresh_hint')}>
                            <RefreshIcon size={15} className={classNames({[classes.spin]: refreshing})}/>
                        </button>
                    )
                    : null}
                {onRemove
                    ? (
                        <button type='button' className={classes.button} onClick={onRemove}
                                aria-label={`${translate('ind_remove')}: ${title}`} title={translate('ind_remove')}>
                            <DrawingToolIcon name='trash' size={18} stroke={1}/>
                        </button>
                    )
                    : null}
                <Dropdown menu={more} trigger={['click']} placement='bottomLeft'>
                    <button type='button' className={classes.button} aria-label={translate('ind_more')} title={translate('ind_more')}>
                        <svg width='18' height='18' viewBox='0 0 18 18' fill='currentColor' aria-hidden='true'>
                            <circle cx='4' cy='9' r='1.3'/><circle cx='9' cy='9' r='1.3'/><circle cx='14' cy='9' r='1.3'/>
                        </svg>
                    </button>
                </Dropdown>
            </span>
        </div>
    );
}

export default LegendRowComponent;
