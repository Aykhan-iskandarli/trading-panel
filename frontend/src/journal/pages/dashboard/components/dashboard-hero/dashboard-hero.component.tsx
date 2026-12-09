import {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {motion} from 'framer-motion';
import {useDispatch} from 'react-redux';
import {useStore} from 'journal/store/store.config';
import {setLastDaySummary} from 'journal/store/store.reducer';
import {Routes} from 'journal/router/routes';
import {dashboardMood} from 'journal/core/helpers/mascot';
import {computeStats, dateKey} from 'journal/core/helpers/trade-stats';
import {formatMoney} from 'journal/core/helpers/format';
import useMascotState from 'journal/core/helpers/use-mascot-state';
import useMascotWeather from 'journal/core/helpers/use-mascot-weather';
import useDayPhase, {accessoryForPhase, minutesToLondonOpen} from 'journal/core/helpers/use-day-phase';
import ButtonComponent from 'journal/core/shared/button/button.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import MascotBubbleComponent from 'journal/core/shared/mascot/mascot-bubble.component';
import useLocalization from 'journal/assets/lang';
import PlusIcon from 'journal/assets/images/icons/plus.icon';
import ArrowRightIcon from 'journal/assets/images/icons/arrow-right.icon';
import ClockIcon from 'journal/assets/images/icons/clock.icon';
import DaySummaryComponent from '../day-summary/day-summary.component';
import {IDashboardHero} from '../../dashboard.d';
import './dashboard-hero.style.scss';

const chipMotion = (index: number) => ({
    initial: {opacity: 0, y: 12, scale: 0.9},
    animate: {opacity: 1, y: 0, scale: 1},
    transition: {delay: 0.5 + index * 0.1, type: 'spring' as const, stiffness: 260, damping: 20},
});

function DashboardHeroComponent({trades, stats, onAddTrade}: IDashboardHero) {

    const translate = useLocalization();
    const navigate = useNavigate();
    const profile = useStore('profile');

    const dispatch = useDispatch();
    const lastDaySummary = useStore('lastDaySummary');
    const {phase, now} = useDayPhase();
    const weather = useMascotWeather(trades);
    const [summaryOpen, setSummaryOpen] = useState<boolean>(false);

    // Salam gün vaxtına görə dəyişir: səhər London açılışına geri sayım, gecə sakit salam.
    const greetMessage = phase === 'morning'
        ? translate('mascot_greet_morning', {name: profile?.name ?? '', minutes: minutesToLondonOpen(now)})
        : phase === 'night'
            ? translate('mascot_greet_night', {name: profile?.name ?? ''})
            : undefined;

    const base = useMemo(() => dashboardMood(trades), [trades]);
    const {mood, message} = useMascotState({
        baseMood: base.mood,
        baseMessage: translate(base.messageKey, base.params),
        greetOnMount: true,
        greetMessage,
    });

    const today = dateKey(now);
    const todays = useMemo(
        () => trades.filter((i) => i.openedAt && dateKey(i.openedAt) === today),
        [trades, today],
    );
    const todayPnl = useMemo(() => computeStats(todays).netPnl, [todays]);

    // NY bağlanandan sonra günün xülasəsi gündə bir dəfə özü açılır.
    useEffect(() => {
        if (phase !== 'evening' || !todays.length || lastDaySummary === today) {
            return;
        }
        const timeout = window.setTimeout(() => {
            setSummaryOpen(true);
            dispatch(setLastDaySummary(today));
        }, 4200);
        return () => window.clearTimeout(timeout);
    }, [phase, todays.length, lastDaySummary, today, dispatch]);

    const handleOpenSummary = useCallback(
        () => {
            setSummaryOpen(true);
        },
        [],
    );

    const handleCloseSummary = useCallback(
        () => {
            setSummaryOpen(false);
        },
        [],
    );

    const handleViewTrades = useCallback(
        () => {
            navigate(Routes.trades);
        },
        [navigate],
    );

    if (!profile) {
        return null;
    }

    const streakText = stats.streak.type === 'win'
        ? translate('dashboard_streak_win', {count: stats.streak.count})
        : stats.streak.type === 'loss'
            ? translate('dashboard_streak_loss', {count: stats.streak.count})
            : translate('dashboard_streak_none');
    const todayTone = todayPnl > 0 ? 'profit' : todayPnl < 0 ? 'loss' : 'none';

    return (
        <section className='dashboard-hero'>
            {/* Loqodakı neon halqanı xatırladan dekor */}
            <span className='dashboard-hero__orbit' aria-hidden='true'>
                <span className='dashboard-hero__orbit-ring'/>
                <span className='dashboard-hero__orbit-ring dashboard-hero__orbit-ring--inner'/>
                <span className='dashboard-hero__orbit-arc'/>
            </span>
            <div className='dashboard-hero__stage'>
                <div className='dashboard-hero__bubble'>
                    <MascotBubbleComponent text={message} placement='top'/>
                </div>
                <MascotComponent
                    gender={profile.gender}
                    mood={mood}
                    weather={weather}
                    accessory={accessoryForPhase[phase]}
                    size={230}
                    label={translate('mascot_label')}
                />
                <span className='dashboard-hero__floor' aria-hidden='true'/>
            </div>

            <div className='dashboard-hero__text'>
                <motion.h1
                    initial={{opacity: 0, x: -20}}
                    animate={{opacity: 1, x: 0}}
                    transition={{delay: 0.15, duration: 0.6, ease: [0.16, 1, 0.3, 1]}}
                >
                    {translate('dashboard_hello')}{' '}
                    <span className='gradient-text'>{profile.name}</span>
                </motion.h1>
                <motion.p
                    initial={{opacity: 0, x: -20}}
                    animate={{opacity: 1, x: 0}}
                    transition={{delay: 0.28, duration: 0.6, ease: [0.16, 1, 0.3, 1]}}
                >
                    {translate('dashboard_subtitle')}
                </motion.p>

                <div className='dashboard-hero__chips'>
                    <motion.span className={`dashboard-hero__chip dashboard-hero__chip--${todayTone}`} {...chipMotion(0)}>
                        <span className='dashboard-hero__chip-label'>{translate('dashboard_today')}</span>
                        <b>{formatMoney(todayPnl)}</b>
                    </motion.span>
                    <motion.span className={`dashboard-hero__chip dashboard-hero__chip--${stats.streak.type === 'win' ? 'profit' : stats.streak.type === 'loss' ? 'loss' : 'none'}`} {...chipMotion(1)}>
                        {streakText}
                    </motion.span>
                    {stats.pending
                        ? (
                            <motion.span className='dashboard-hero__chip dashboard-hero__chip--open' {...chipMotion(2)}>
                                <span className='dashboard-hero__live-dot'/>
                                {stats.pending} {translate('outcome_pending')}
                            </motion.span>
                        )
                        : null
                    }
                </div>

                <motion.div
                    className='dashboard-hero__actions'
                    initial={{opacity: 0, y: 16}}
                    animate={{opacity: 1, y: 0}}
                    transition={{delay: 0.75, duration: 0.5}}
                >
                    <ButtonComponent type='primary' gradient size='large' icon={<PlusIcon size={18}/>} onClick={onAddTrade}>
                        {translate('trades_add')}
                    </ButtonComponent>
                    <ButtonComponent outline size='large' icon={<ArrowRightIcon size={18}/>} iconPosition='end' onClick={handleViewTrades}>
                        {translate('menu_trades')}
                    </ButtonComponent>
                    {todays.length
                        ? (
                            <ButtonComponent outline size='large' icon={<ClockIcon size={18}/>} onClick={handleOpenSummary}>
                                {translate('day_summary_title')}
                            </ButtonComponent>
                        )
                        : null
                    }
                </motion.div>
            </div>

            <DaySummaryComponent open={summaryOpen} trades={todays} gender={profile.gender} onClose={handleCloseSummary}/>
        </section>
    );
}

export default DashboardHeroComponent;
