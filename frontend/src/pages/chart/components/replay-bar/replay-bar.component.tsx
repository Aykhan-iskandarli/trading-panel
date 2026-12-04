import {useCallback} from 'react';
import {DatePicker, Tooltip} from 'antd';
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
import {REPLAY_SPEEDS, REPLAY_STEPS, stepAllowed, wallToUtc} from '../../helpers/replay';
import {IReplayStep} from '../../chart';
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

    const handleSpeed = useCallback(
        (event: React.MouseEvent<HTMLButtonElement>) => onSpeed(Number(event.currentTarget.dataset.value)),
        [onSpeed],
    );

    const handleStepSize = useCallback(
        (event: React.MouseEvent<HTMLButtonElement>) => onStepSize(event.currentTarget.dataset.value as IReplayStep),
        [onStepSize],
    );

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
                    <ShuffleIcon size={17}/>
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
                                <ReplayIcon size={17}/>
                            </button>
                        </Tooltip>
                        <span className={classes.divider}/>
                        <Tooltip title={`${translate(replay.playing ? 'replay_pause' : 'replay_play')} (Shift+↓)`}>
                            <button type='button' className={classNames(classes.button, classes.primary)}
                                    onClick={onTogglePlay} disabled={ended}
                                    aria-label={translate(replay.playing ? 'replay_pause' : 'replay_play')}>
                                {replay.playing ? <PauseIcon size={17}/> : <PlayIcon size={17}/>}
                            </button>
                        </Tooltip>
                        <Tooltip title={`${translate('replay_step')} (Shift+→)`}>
                            <button type='button' className={classes.button} onClick={onStep} disabled={ended}
                                    aria-label={translate('replay_step')}>
                                <StepForwardIcon size={17}/>
                            </button>
                        </Tooltip>
                        <span className={classes.divider}/>
                        <span className={classes.label}>{translate('replay_speed')}</span>
                        <div className={classes.group} role='group' aria-label={translate('replay_speed')}>
                            {REPLAY_SPEEDS.map((s) => (
                                <button key={s} type='button' data-value={s} onClick={handleSpeed}
                                        className={classNames(classes.chip, {[classes.chipOn]: replay.speed === s})}
                                        aria-pressed={replay.speed === s}>
                                    {`${s}x`}
                                </button>
                            ))}
                        </div>
                        <span className={classes.label}>{translate('replay_step_size')}</span>
                        <div className={classes.group} role='group' aria-label={translate('replay_step_size')}>
                            {REPLAY_STEPS.filter((s) => stepAllowed(s, tf)).map((s) => (
                                <button key={s} type='button' data-value={s} onClick={handleStepSize}
                                        className={classNames(classes.chip, {[classes.chipOn]: replay.step === s})}
                                        aria-pressed={replay.step === s}>
                                    {s === 'bar' ? translate('replay_step_bar') : s}
                                </button>
                            ))}
                        </div>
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
                                <CloseIcon size={17}/>
                            </button>
                        </Tooltip>
                    </>
                )
                : null}
        </motion.div>
    );
}

export default ReplayBarComponent;
