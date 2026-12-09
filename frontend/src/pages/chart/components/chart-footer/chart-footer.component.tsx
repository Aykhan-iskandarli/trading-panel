import {useCallback, useEffect, useMemo, useState} from 'react';
import {Calendar, Dropdown, Popover, Tooltip} from 'antd';
import type {Dayjs} from 'dayjs';
import type {MenuProps} from 'antd';
import {useDispatch} from 'react-redux';
import classNames from 'classnames';
import {IScaleMode, ITimeZone} from 'store/store';
import {useStore} from 'store/store.config';
import {setScaleMode} from 'store/store.reducer';
import {AUTO_SCALE_EVENT} from 'core/configs/chart.config';
import {TIME_ZONES} from 'core/helpers/time-zone';
import useLocalization from 'assets/lang';
import CalendarIconComponent from 'assets/images/icons/calendar.icon';
import {useChartFooterStyles} from './chart-footer.style';
import {IChartFooter, IChartRange} from './chart-footer';

const DAY = 86400;
// Calendar spans of the range buttons ('ytd' and 'all' are worked out from the data).
export const RANGE_SECONDS: Record<Exclude<IChartRange, 'ytd' | 'all'>, number> = {
    '1d': DAY, '5d': 5 * DAY, '1m': 30 * DAY, '3m': 91 * DAY, '6m': 182 * DAY, '1y': 365 * DAY, '5y': 1826 * DAY,
};
const RANGES: {value: IChartRange; label: string}[] = [
    {value: '1d', label: '1D'}, {value: '5d', label: '5D'}, {value: '1m', label: '1M'}, {value: '3m', label: '3M'},
    {value: '6m', label: '6M'}, {value: 'ytd', label: 'YTD'}, {value: '1y', label: '1Y'}, {value: '5y', label: '5Y'},
    {value: 'all', label: 'All'},
];

// "07:42:29 UTC-5" in the chosen zone.
const clockText = (now: Date, timeZone: ITimeZone): string => {
    const time = new Intl.DateTimeFormat('en-GB', {timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false})
        .format(now);
    const zone = new Intl.DateTimeFormat('en-US', {timeZone, timeZoneName: 'shortOffset'})
        .formatToParts(now).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
    return `${time} ${zone.replace('GMT', 'UTC')}`;
};

// The thin row under the charts: history ranges on the left, the clock / time zone on the right.
function ChartFooterComponent({timeZone, onTimeZoneChange, onRange, onGoTo}: IChartFooter) {

    const translate = useLocalization();
    const classes = useChartFooterStyles();
    const [now, setNow] = useState(() => new Date());
    const dispatch = useDispatch();
    const scaleMode = useStore('scaleMode');

    // % and log switch on and off like TradingView's; auto fits every chart's prices again.
    const handleScale = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        const mode = e.currentTarget.value as IScaleMode;
        dispatch(setScaleMode(scaleMode === mode ? 'normal' : mode));
    }, [dispatch, scaleMode]);

    // TradingView's 'Go to': a date (in the chosen zone) becomes the middle of every chart.
    const [goOpen, setGoOpen] = useState(false);
    const handleGoTo = useCallback((day: Dayjs, info?: {source: string}) => {
        if (info && info.source !== 'date') {
            return;   // month / year switched in the header: keep the calendar open
        }
        setGoOpen(false);
        onGoTo(Date.UTC(day.year(), day.month(), day.date()) / 1000);
    }, [onGoTo]);

    const handleAuto = useCallback(() => {
        window.dispatchEvent(new Event(AUTO_SCALE_EVENT));
    }, []);

    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(id);
    }, []);

    const zoneMenu = useMemo<MenuProps>(() => ({
        items: TIME_ZONES.map((tz) => ({key: tz.value, label: translate(tz.labelKey)})),
        selectable: true,
        selectedKeys: [timeZone],
        onClick: ({key}) => onTimeZoneChange(key as ITimeZone),
    }), [timeZone, translate, onTimeZoneChange]);

    const handleRange = useCallback(
        (e: React.MouseEvent<HTMLButtonElement>) => {
            onRange(e.currentTarget.value as IChartRange);
        },
        [onRange],
    );

    return (
        <div className={classes.footer} role='toolbar' aria-label={translate('chart_footer')}>
            {RANGES.map((r) => (
                <button key={r.value} type='button' value={r.value} className={classes.button} onClick={handleRange}>
                    {r.label}
                </button>
            ))}
            <span className={classes.divider}/>
            <Popover open={goOpen} onOpenChange={setGoOpen} trigger='click' placement='topLeft' arrow={false}
                     content={<div className={classes.calendar}><Calendar fullscreen={false} onSelect={handleGoTo}/></div>}>
                <Tooltip title={translate('go_to_date')} placement='top'>
                    <button type='button' className={classes.button} aria-label={translate('go_to_date')}>
                        <CalendarIconComponent size={18} stroke={1.3}/>
                    </button>
                </Tooltip>
            </Popover>
            <span className={classes.spacer}/>
            <Dropdown menu={zoneMenu} trigger={['click']} placement='topRight'>
                <button type='button' className={classes.button} aria-label={translate('time_zone')}>
                    <span className={classes.clock}>{clockText(now, timeZone)}</span>
                </button>
            </Dropdown>
            <span className={classes.divider}/>
            <button type='button' value='percent' className={classNames(classes.button, {[classes.on]: scaleMode === 'percent'})}
                    aria-pressed={scaleMode === 'percent'} title={translate('scale_percent')} onClick={handleScale}>%</button>
            <button type='button' value='log' className={classNames(classes.button, {[classes.on]: scaleMode === 'log'})}
                    aria-pressed={scaleMode === 'log'} title={translate('scale_log')} onClick={handleScale}>log</button>
            <button type='button' className={classes.button} title={translate('scale_auto')} onClick={handleAuto}>auto</button>
        </div>
    );
}

export default ChartFooterComponent;
