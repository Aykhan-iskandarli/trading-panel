import {useCallback, useMemo} from 'react';
import {Tooltip} from 'antd';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {ITimeZone} from 'store/store';
import PillGroupComponent from 'core/shared/pill-group/pill-group.component';
import {IPillOption} from 'core/shared/pill-group/pill-group';
import {TIME_ZONES} from 'core/helpers/time-zone';
import useLocalization from 'assets/lang';
import LinkIcon from 'assets/images/icons/link.icon';
import ReplayIcon from 'assets/images/icons/replay.icon';
import {useChartToolbarStyles} from './chart-toolbar.style';
import {IChartToolbar} from './chart-toolbar';

const NO_PARTNER = 'none';

function ChartToolbarComponent({
    mains, instrument, timeframes, timeframe, partner, timeZone, syncCharts,
    onInstrumentChange, onTimeframeChange, onPartnerChange, onTimeZoneChange, onSyncToggle,
    replayActive, onReplayToggle,
}: IChartToolbar) {

    const translate = useLocalization();
    const classes = useChartToolbarStyles();

    const instrumentOptions = useMemo<IPillOption[]>(
        () => mains.map((i) => ({value: i.id ?? '', label: i.label ?? i.id})),
        [mains],
    );

    const timeframeOptions = useMemo<IPillOption[]>(
        () => timeframes.map((tf) => {
            const available = instrument?.timeframes.includes(tf) ?? false;
            return {
                value: tf,
                label: tf,
                disabled: !available,
                tooltip: available ? undefined : translate('tf_unavailable'),
            };
        }),
        [timeframes, instrument, translate],
    );

    const partnerOptions = useMemo<IPillOption[]>(
        () => [
            ...(instrument?.partners ?? []).map((p) => ({value: p.instrument ?? '', label: p.name ?? p.instrument})),
            {value: NO_PARTNER, label: translate('partner_none')},
        ],
        [instrument, translate],
    );

    const timeZoneOptions = useMemo<IPillOption[]>(
        () => TIME_ZONES.map((tz) => ({value: tz.value, label: translate(tz.labelKey)})),
        [translate],
    );

    const handlePartnerChange = useCallback(
        (value: string) => {
            onPartnerChange(value === NO_PARTNER ? null : value);
        },
        [onPartnerChange],
    );

    const handleTimeZoneChange = useCallback(
        (value: string) => {
            onTimeZoneChange(value as ITimeZone);
        },
        [onTimeZoneChange],
    );

    return (
        <motion.div
            className={classes.toolbar}
            initial={{opacity: 0, y: -10}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.3, ease: [0.22, 1, 0.36, 1]}}
        >
            <div className={classes.group}>
                <span className={classes.label}>{translate('instrument')}</span>
                <PillGroupComponent
                    options={instrumentOptions}
                    value={instrument?.id ?? null}
                    onChange={onInstrumentChange}
                    layoutId='toolbar-instrument'
                    ariaLabel={translate('instrument')}
                />
            </div>
            <div className={classes.group}>
                <span className={classes.label}>{translate('timeframe')}</span>
                <PillGroupComponent
                    options={timeframeOptions}
                    value={timeframe}
                    onChange={onTimeframeChange}
                    layoutId='toolbar-timeframe'
                    ariaLabel={translate('timeframe')}
                    mono
                />
            </div>
            <div className={classes.group}>
                <span className={classes.label}>{translate('partner')}</span>
                <PillGroupComponent
                    options={partnerOptions}
                    value={partner ?? NO_PARTNER}
                    onChange={handlePartnerChange}
                    layoutId='toolbar-partner'
                    ariaLabel={translate('partner')}
                />
            </div>
            <div className={classes.spacer}/>
            <div className={classes.group}>
                <span className={classes.label}>{translate('time_zone')}</span>
                <PillGroupComponent
                    options={timeZoneOptions}
                    value={timeZone}
                    onChange={handleTimeZoneChange}
                    layoutId='toolbar-timezone'
                    ariaLabel={translate('time_zone')}
                />
            </div>
            <Tooltip title={translate(replayActive ? 'replay_exit' : 'replay_start')}>
                <button
                    type='button'
                    className={classNames(classes.sync, {[classes.syncOn]: replayActive})}
                    aria-label={translate(replayActive ? 'replay_exit' : 'replay_start')}
                    aria-pressed={replayActive}
                    disabled={!instrument}
                    onClick={onReplayToggle}
                >
                    <ReplayIcon size={18}/>
                </button>
            </Tooltip>
            <Tooltip title={translate('sync_charts')}>
                <button
                    type='button'
                    className={classNames(classes.sync, {[classes.syncOn]: syncCharts})}
                    aria-label={translate('sync_charts')}
                    aria-pressed={syncCharts}
                    disabled={!partner}
                    onClick={onSyncToggle}
                >
                    <LinkIcon size={18}/>
                </button>
            </Tooltip>
        </motion.div>
    );
}

export default ChartToolbarComponent;
