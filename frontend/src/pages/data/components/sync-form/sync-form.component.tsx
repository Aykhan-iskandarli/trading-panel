import {MouseEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {Button, InputNumber} from 'antd';
import classNames from 'classnames';
import GlassCardComponent from 'core/shared/glass-card/glass-card.component';
import {TF_SECONDS} from 'core/configs/chart.config';
import useLocalization from 'assets/lang';
import DatabaseIcon from 'assets/images/icons/database.icon';
import {useSyncFormStyles} from './sync-form.style';
import {ISyncForm} from './sync-form';

const SYNC_TFS = ['M1', 'M5', 'M15', 'M30', 'H1', 'H4', 'D', 'W'];   // what OANDA serves directly
const DEFAULT_TFS = ['M1', 'M5', 'M15', 'H1', 'H4', 'D', 'W'];
const MAX_DAYS = 1825;   // 5 years, same limit as the backend
const PER_REQUEST = 5000;
const SECONDS_PER_REQUEST = 1.2;   // rough: one OANDA page with 5000 candles
const TRADING_SHARE = 5 / 7;       // markets are closed at the weekend

const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

function SyncFormComponent({groups, disabled, starting, onStart}: ISyncForm) {

    const translate = useLocalization();
    const classes = useSyncFormStyles();
    const allIds = useMemo(() => groups.flatMap((g) => g.instruments.map((i) => i.id)), [groups]);
    const [instruments, setInstruments] = useState<string[]>([]);
    const [tfs, setTfs] = useState<string[]>(DEFAULT_TFS);
    const [days, setDays] = useState<number>(MAX_DAYS);

    useEffect(() => {
        setInstruments((current) => (current.length ? current.filter((id) => allIds.includes(id)) : allIds));
    }, [allIds]);

    // Requests ~ bars / 5000 per series; time ~ 1.2 s per request. Only a guess: already stored data is skipped.
    const estimate = useMemo(() => {
        let requests = 0;
        for (const tf of tfs) {
            const bars = (days * 86400 * TRADING_SHARE) / (TF_SECONDS[tf] ?? 60);
            requests += Math.max(1, Math.ceil(bars / PER_REQUEST)) * instruments.length;
        }
        return {requests, minutes: Math.max(1, Math.round((requests * SECONDS_PER_REQUEST) / 60))};
    }, [tfs, days, instruments]);

    // The preset button that matches the current choice is shown as selected; a manual change clears it.
    const activePreset = useMemo(() => {
        const sameTfs = (list: string[]) => list.length === tfs.length && list.every((tf) => tfs.includes(tf));
        const allOn = allIds.length > 0 && allIds.every((id) => instruments.includes(id));
        if (!allOn) {
            return null;
        }
        if (days === 3 && sameTfs(['H1'])) {
            return 'test';
        }
        return days === MAX_DAYS && sameTfs(DEFAULT_TFS) ? 'full' : null;
    }, [tfs, days, instruments, allIds]);

    const handleInstrumentClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const {id} = event.currentTarget.dataset;
            if (id) {
                setInstruments((list) => toggle(list, id));
            }
        },
        [],
    );

    const handleGroupClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const group = groups.find((g) => g.key === event.currentTarget.dataset.group);
            if (!group) {
                return;
            }
            const ids = group.instruments.map((i) => i.id);
            setInstruments((list) => (ids.every((id) => list.includes(id))
                ? list.filter((id) => !ids.includes(id))
                : [...new Set([...list, ...ids])]));
        },
        [groups],
    );

    const handleTfClick = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            const {tf} = event.currentTarget.dataset;
            if (tf) {
                setTfs((list) => toggle(list, tf));
            }
        },
        [],
    );

    const handleDaysChange = useCallback(
        (value: number | null) => {
            setDays(Math.min(MAX_DAYS, Math.max(1, value ?? 1)));
        },
        [],
    );

    const handlePreset = useCallback(
        (event: MouseEvent<HTMLButtonElement>) => {
            if (event.currentTarget.dataset.preset === 'test') {
                setTfs(['H1']);
                setDays(3);
            } else {
                setTfs(DEFAULT_TFS);
                setDays(MAX_DAYS);
            }
            setInstruments(allIds);
        },
        [allIds],
    );

    const handleStart = useCallback(
        () => {
            onStart({instruments, tfs: SYNC_TFS.filter((tf) => tfs.includes(tf)), days});
        },
        [onStart, instruments, tfs, days],
    );

    return (
        <GlassCardComponent title={translate('data_sync_title')} icon={<DatabaseIcon size={16}/>} delay={0.05}>
            <div className={classes.form}>
                <div className={classes.presets} role='group'>
                    <button type='button' aria-pressed={activePreset === 'test'}
                            className={classNames(classes.preset, {[classes.presetOn]: activePreset === 'test'})} data-preset='test' onClick={handlePreset}>
                        {translate('data_preset_test')}
                    </button>
                    <button type='button' aria-pressed={activePreset === 'full'}
                            className={classNames(classes.preset, {[classes.presetOn]: activePreset === 'full'})} data-preset='full' onClick={handlePreset}>
                        {translate('data_preset_full')}
                    </button>
                </div>

                <div className={classes.section}>
                    <span className={classes.label}>{translate('data_sync_instruments')}</span>
                    <div className={classes.groups}>
                        {groups.map((group) => {
                            const allOn = group.instruments.every((i) => instruments.includes(i.id));
                            return (
                                <div key={group.key} className={classes.group}>
                                    <div className={classes.groupHead}>
                                        {group.label}
                                        <button type='button' className={classes.link} data-group={group.key}
                                                onClick={handleGroupClick}>
                                            {translate(allOn ? 'data_select_none' : 'data_select_all')}
                                        </button>
                                    </div>
                                    <div className={classes.chips}>
                                        {group.instruments.map((i) => {
                                            const on = instruments.includes(i.id);
                                            return (
                                                <button key={i.id} type='button' aria-pressed={on} data-id={i.id}
                                                        className={classNames(classes.chip, {[classes.chipOn]: on})}
                                                        onClick={handleInstrumentClick}>
                                                    {i.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className={classes.section}>
                    <span className={classes.label}>{translate('data_sync_tfs')}</span>
                    <div className={classes.chips}>
                        {SYNC_TFS.map((tf) => {
                            const on = tfs.includes(tf);
                            return (
                                <button key={tf} type='button' aria-pressed={on} data-tf={tf}
                                        className={classNames(classes.chip, classes.tfChip, {[classes.chipOn]: on})}
                                        onClick={handleTfClick}>
                                    {tf}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className={classes.footer}>
                    <div className={classes.section}>
                        <label className={classes.label} htmlFor='sync-days'>{translate('data_sync_days')}</label>
                        <InputNumber id='sync-days' className={classes.days} min={1} max={MAX_DAYS} value={days}
                                     onChange={handleDaysChange}/>
                    </div>
                    <span className={classes.estimate}>
                        {translate('data_sync_estimate', {requests: estimate.requests, minutes: estimate.minutes})}
                    </span>
                    <Button type='primary' size='large' loading={starting}
                            disabled={disabled || !instruments.length || !tfs.length} onClick={handleStart}>
                        {translate('data_sync_start')}
                    </Button>
                </div>
                <span className={classes.hint}>{translate('data_sync_only_missing')}</span>
            </div>
        </GlassCardComponent>
    );
}

export default SyncFormComponent;
