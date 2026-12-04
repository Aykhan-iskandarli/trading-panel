import {Button} from 'antd';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {useStore} from 'store/store.config';
import GlassCardComponent from 'core/shared/glass-card/glass-card.component';
import {formatTime} from 'core/helpers/time-zone';
import useLocalization from 'assets/lang';
import ReplayIcon from 'assets/images/icons/replay.icon';
import {useSyncProgressStyles} from './sync-progress.style';
import {ISyncProgress} from './sync-progress';

function SyncProgressComponent({job, labels, cancelling, onCancel}: ISyncProgress) {

    const translate = useLocalization();
    const classes = useSyncProgressStyles();
    const timeZone = useStore('timeZone');
    const lang = useStore('lang');
    const running = job.status === 'running';
    const percent = Math.round(job.overall * 100);

    return (
        <GlassCardComponent
            title={`${translate('data_progress_title')} · ${translate(`job_${job.status ?? 'done'}`)}`}
            icon={<ReplayIcon size={16}/>}
            delay={0.1}
            extra={running
                ? <Button danger size='small' loading={cancelling} onClick={onCancel}>{translate('data_progress_cancel')}</Button>
                : null}
        >
            <div className={classes.overall}>
                <div className={classes.track} role='progressbar' aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                    <motion.div className={classes.fill} initial={false} animate={{width: `${percent}%`}}
                                transition={{duration: 0.6, ease: 'easeOut'}}/>
                    {running ? <span className={classes.shine}/> : null}
                </div>
                <span className={classes.percent}>{percent}%</span>
            </div>
            <ul className={classes.list}>
                {job.items.map((item) => {
                    const status = item.status ?? 'queued';
                    return (
                        <motion.li key={`${item.instrument}-${item.tf}`} className={classes.item} layout>
                            <div className={classes.itemHead}>
                                <strong>{labels[item.instrument ?? ''] ?? item.instrument}</strong>
                                <span className={classes.tf}>{item.tf}</span>
                                <span className={classNames(classes.badge, classes[status])}>
                                    {translate(`status_${status}`)}
                                </span>
                            </div>
                            <div className={classes.miniTrack}>
                                <motion.div className={classes.miniFill} initial={false}
                                            animate={{width: `${Math.round(job.fraction(item) * 100)}%`}}
                                            transition={{duration: 0.5}}/>
                            </div>
                            <div className={classes.meta}>
                                <span>{translate('data_progress_bars', {count: item.written.toLocaleString()})}</span>
                                <span>{item.current !== null ? formatTime(item.current, timeZone, lang) : '—'}</span>
                            </div>
                            {item.error ? <span className={classes.error}>{item.error}</span> : null}
                        </motion.li>
                    );
                })}
            </ul>
        </GlassCardComponent>
    );
}

export default SyncProgressComponent;
