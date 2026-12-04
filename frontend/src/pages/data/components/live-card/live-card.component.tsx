import classNames from 'classnames';
import {useStore} from 'store/store.config';
import GlassCardComponent from 'core/shared/glass-card/glass-card.component';
import {formatTime} from 'core/helpers/time-zone';
import useLocalization from 'assets/lang';
import PulseIcon from 'assets/images/icons/pulse.icon';
import {useLiveCardStyles} from './live-card.style';
import {ILiveCard} from './live-card';

// No price for this long while connected: the market is closed.
const IDLE_AFTER_SECONDS = 120;

function LiveCardComponent({live}: ILiveCard) {

    const translate = useLocalization();
    const classes = useLiveCardStyles();
    const timeZone = useStore('timeZone');
    const lang = useStore('lang');

    const fresh = live.lastTick !== null && Date.now() / 1000 - live.lastTick < IDLE_AFTER_SECONDS;
    const tone = live.stream === 'connected' ? (fresh ? 'ok' : 'idle')
        : live.stream === 'connecting' ? 'wait' : 'bad';
    const streamText = live.stream === 'connected' && !fresh
        ? translate('data_live_closed')
        : translate(`data_live_stream_${live.stream}`);

    return (
        <GlassCardComponent title={translate('data_live_title')} icon={<PulseIcon size={16}/>} delay={0.05}>
            <div className={classes.grid}>
                <div className={classes.item}>
                    <span className={classes.label}>{translate('data_live_stream')}</span>
                    <span className={classNames(classes.state, classes[tone])} role='status'>
                        <span className={classes.dot}/>
                        {streamText}
                    </span>
                    {live.lastTick !== null
                        ? <span className={classes.sub}>
                            {translate('data_live_last_tick', {time: formatTime(Math.floor(live.lastTick), timeZone, lang)})}
                        </span>
                        : null}
                    {live.stream === 'error' && live.streamError
                        ? <span className={classes.error}>{live.streamError}</span>
                        : null}
                </div>
                <div className={classes.item}>
                    <span className={classes.label}>{translate('data_live_autosync')}</span>
                    <span className={classNames(classes.state, live.autosyncRunning ? classes.ok : classes.bad)}>
                        <span className={classes.dot}/>
                        {translate(live.autosyncRunning ? 'data_live_autosync_on' : 'data_live_autosync_off')}
                    </span>
                    <span className={classes.sub}>
                        {live.autosyncLastRun !== null
                            ? translate('data_live_autosync_last', {
                                time: formatTime(live.autosyncLastRun, timeZone, lang),
                                bars: String(live.autosyncWritten),
                            })
                            : translate('data_live_autosync_never')}
                    </span>
                    {live.autosyncError ? <span className={classes.error}>{live.autosyncError}</span> : null}
                </div>
            </div>
            <p className={classes.note}>{translate('data_live_note')}</p>
        </GlassCardComponent>
    );
}

export default LiveCardComponent;
