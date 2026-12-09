import {useCallback, useMemo} from 'react';
import {DatePicker, Dropdown, Tooltip} from 'antd';
import type {MenuProps} from 'antd';
import type {Dayjs} from 'dayjs';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {useStore} from 'store/store.config';
import {formatTime} from 'core/helpers/time-zone';
import useLocalization from 'assets/lang';
import PlayIcon from 'assets/images/icons/play.icon';
import PauseIcon from 'assets/images/icons/pause.icon';
import StepForwardIcon from 'assets/images/icons/step-forward.icon';
import ShuffleIcon from 'assets/images/icons/shuffle.icon';
import CloseIcon from 'assets/images/icons/close.icon';
import ReplayIcon from 'assets/images/icons/replay.icon';
import ChevronDownIcon from 'assets/images/icons/chevron-down.icon';
import {REPLAY_SPEEDS, REPLAY_STEPS, stepAllowed, wallToUtc} from '../../helpers/replay';
import {IReplayStep} from '../../chart';
import {tfLabel} from '../chart-toolbar/chart-toolbar.component';
import {useReplayBarStyles} from './replay-bar.style';
import {IReplayBar} from './replay-bar';

function ReplayBarComponent({
    replay, picking, ended, loading, tf, timeZone,
    onPickAgain, onCancelPicking, onStartAt, onRandom, onExit, onStep, onTogglePlay, onSpeed, onStepSize,
}: IReplayBar) {

    const translate = useLocalization();
    const classes = useReplayBarStyles();
    const lang = useStore('lang');

    // The picker shows wall-clock time; read it as a time of the chart's zone.
    const handleDate = useCallback(
        (value: Dayjs | null) => {
            if (!value) {
                return;
            }
            const wall = Date.UTC(value.year(), value.month(), value.date(), value.hour(), value.minute()) / 1000;
            onStartAt(wallToUtc(wall, timeZone));
        },
        [onStartAt, timeZone],
    );

    // TradingView: speed and update interval as small dropdowns ("3x ▾", "1m ▾").
    const speedMenu = useMemo<MenuProps>(() => ({
        items: [...REPLAY_SPEEDS].reverse().map((s) => ({key: String(s), label: `${s}x`})),
        selectable: true,
        selectedKeys: [String(replay?.speed ?? '')],
        onClick: ({key}) => onSpeed(Number(key)),
    }), [replay?.speed, onSpeed]);

    const stepName = useCallback(
        (s: IReplayStep) => (s === 'bar' ? translate('replay_step_bar') : tfLabel(s)),
        [translate],
    );
    const stepMenu = useMemo<MenuProps>(() => ({
        items: REPLAY_STEPS.filter((s) => stepAllowed(s, tf)).map((s) => ({key: s, label: stepName(s)})),
        selectable: true,
        selectedKeys: [replay?.step ?? ''],
        onClick: ({key}) => onStepSize(key as IReplayStep),
    }), [tf, replay?.step, stepName, onStepSize]);

    const startChooser = (
        <>
            <DatePicker
                className={classes.picker}
                showTime={{format: 'HH:mm'}}
                format='YYYY-MM-DD HH:mm'
                placeholder={translate('replay_pick_date')}
                aria-label={translate('replay_pick_date')}
                onOk={handleDate}
                size='small'
            />
            <Tooltip title={translate('replay_random_hint')}>
                <button type='button' className={classes.button} onClick={onRandom}
                        aria-label={translate('replay_random')}>
                    <ShuffleIcon size={18}/>
                </button>
            </Tooltip>
        </>
    );

    return (
        <motion.div
            className={classes.bar}
            role='toolbar'
            aria-label={translate('replay')}
            initial={{opacity: 0, y: 12, x: '-50%'}}
            animate={{opacity: 1, y: 0, x: '-50%'}}
            exit={{opacity: 0, y: 12, x: '-50%'}}
            transition={{duration: 0.2}}
        >
            {picking
                ? (
                    <>
                        <span className={classes.hint}>{translate('replay_pick_hint')}</span>
                        {startChooser}
                        <span className={classes.divider}/>
                        <button type='button' className={classes.button}
                                onClick={replay ? onCancelPicking : onExit}>
                            {translate('replay_cancel')}
                        </button>
                    </>
                )
                : null}

            {replay && !picking
                ? (
                    <>
                        <Tooltip title={translate('replay_pick_again')}>
                            <button type='button' className={classes.button} onClick={onPickAgain}
                                    aria-label={translate('replay_pick_again')}>
                                <ReplayIcon size={18}/>
                            </button>
                        </Tooltip>
                        <span className={classes.divider}/>
                        <Tooltip title={`${translate(replay.playing ? 'replay_pause' : 'replay_play')} (Shift+↓)`}>
                            <button type='button' className={classes.button}
                                    onClick={onTogglePlay} disabled={ended}
                                    aria-label={translate(replay.playing ? 'replay_pause' : 'replay_play')}>
                                {replay.playing ? <PauseIcon size={18}/> : <PlayIcon size={18}/>}
                            </button>
                        </Tooltip>
                        <Tooltip title={`${translate('replay_step')} (Shift+→)`}>
                            <button type='button' className={classes.button} onClick={onStep} disabled={ended}
                                    aria-label={translate('replay_step')}>
                                <StepForwardIcon size={18}/>
                            </button>
                        </Tooltip>
                        <span className={classes.divider}/>
                        <Dropdown menu={speedMenu} trigger={['click']} placement='top'>
                            <Tooltip title={translate('replay_speed')}>
                                <button type='button' className={classNames(classes.button, classes.select)} aria-label={translate('replay_speed')}>
                                    {`${replay.speed}x`}
                                    <ChevronDownIcon size={13}/>
                                </button>
                            </Tooltip>
                        </Dropdown>
                        <Dropdown menu={stepMenu} trigger={['click']} placement='top'>
                            <Tooltip title={translate('replay_step_size')}>
                                <button type='button' className={classNames(classes.button, classes.select)} aria-label={translate('replay_step_size')}>
                                    {stepName(replay.step)}
                                    <ChevronDownIcon size={13}/>
                                </button>
                            </Tooltip>
                        </Dropdown>
                        <span className={classes.divider}/>
                        <span className={classes.clock} aria-live='off'>
                            {formatTime(replay.cursor, timeZone, lang)}
                            {ended || loading
                                ? <span className={classes.state}>{translate(ended ? 'replay_end' : 'loading')}</span>
                                : null}
                        </span>
                        <Tooltip title={translate('replay_exit')}>
                            <button type='button' className={classes.button} onClick={onExit}
                                    aria-label={translate('replay_exit')}>
                                <CloseIcon size={18}/>
                            </button>
                        </Tooltip>
                    </>
                )
                : null}
        </motion.div>
    );
}

export default ReplayBarComponent;
