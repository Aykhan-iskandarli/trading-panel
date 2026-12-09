import {CSSProperties, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Drawer} from 'antd';
import {AnimatePresence, motion} from 'framer-motion';
import classNames from 'classnames';
import {dailyResults, dateKey} from 'journal/core/helpers/trade-stats';
import {formatDate, formatDateTime, formatMoney, formatNumber} from 'journal/core/helpers/format';
import PageHeaderComponent from 'journal/core/shared/page-header/page-header.component';
import CountUpComponent from 'journal/core/shared/count-up/count-up.component';
import EmptyStateComponent from 'journal/core/shared/empty-state/empty-state.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import {useStore} from 'journal/store/store.config';
import {useGetTrades} from 'journal/pages/trades/actions/trades.query';
import {outcomeLabelKey} from 'journal/pages/trades/trades.constants';
import useLocalization from 'journal/assets/lang';
import CalendarIcon from 'journal/assets/images/icons/calendar.icon';
import ChevronRightIcon from 'journal/assets/images/icons/chevron-right.icon';
import {ICalendarMonth, ICalendarWalk, ICalendarWeek} from './calendar.d';
import './calendar.style.scss';

const weekDays = [1, 2, 3, 4, 5, 6, 7];

const MEASURE_MS = 450;
const WALK_DELAY = 0.2;
const WALK_STEP = 0.24;
const WALK_LINGER = 1.4;

const formatCount = (value: number) => formatNumber(Math.round(value));

const buildWeeks = ({year, month}: ICalendarMonth, days: ReturnType<typeof dailyResults>): ICalendarWeek[] => {
    const first = new Date(year, month, 1);
    // Həftə bazar ertəsindən başlayır.
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - offset);
    const today = dateKey(new Date());
    const weeks: ICalendarWeek[] = [];

    for (let w = 0; w < 6; w++) {
        const cells = weekDays.map((_, d) => {
            const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
            const key = dateKey(date);
            return {
                key,
                day: date.getDate(),
                inMonth: date.getMonth() === month,
                isToday: key === today,
                result: days[key] ?? null,
            };
        });
        if (w > 3 && !cells.some((cell) => cell.inMonth)) {
            break;
        }
        const inMonth = cells.filter((cell) => cell.inMonth && cell.result);
        weeks.push({
            cells,
            pnl: inMonth.reduce((sum, cell) => sum + (cell.result?.pnl ?? 0), 0),
            count: inMonth.reduce((sum, cell) => sum + (cell.result?.count ?? 0), 0),
        });
    }
    return weeks;
};

function CalendarComponent() {

    const translate = useLocalization();
    const {data} = useGetTrades();

    const now = new Date();
    const [current, setCurrent] = useState<ICalendarMonth>({year: now.getFullYear(), month: now.getMonth()});
    const [direction, setDirection] = useState<number>(0);
    const [selectedDay, setSelectedDay] = useState<string | null>(null);
    const [walk, setWalk] = useState<ICalendarWalk | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const profile = useStore('profile');

    const trades = useMemo(() => data ?? [], [data]);
    const days = useMemo(() => dailyResults(trades), [trades]);
    const weeks = useMemo(() => buildWeeks(current, days), [current, days]);
    const monthKey = `${current.year}-${current.month}`;

    // Ayın trade günləri xronoloji sırada — xarakterin "marşrutu".
    const walkOrder = useMemo(
        () => {
            const order: Record<string, number> = {};
            weeks.flatMap((week) => week.cells)
                .filter((cell) => cell.inMonth && cell.result)
                .forEach((cell, index) => {
                    order[cell.key] = index;
                });
            return order;
        },
        [weeks],
    );

    // Hüceyrələr ekranda yerləşəndən sonra onların koordinatları ölçülür.
    useEffect(() => {
        setWalk(null);
        const timeout = window.setTimeout(() => {
            const container = scrollRef.current;
            if (!container) {
                return;
            }
            const base = container.getBoundingClientRect();
            const stops = [...container.querySelectorAll<HTMLElement>('.calendar__cell--active:not(.calendar__cell--outside)')]
                .map((cell) => {
                    const rect = cell.getBoundingClientRect();
                    return {
                        x: rect.left - base.left + container.scrollLeft + rect.width / 2,
                        y: rect.top - base.top + container.scrollTop + rect.height / 2,
                    };
                });
            setWalk(stops.length ? {key: monthKey, stops} : null);
        }, MEASURE_MS);
        return () => window.clearTimeout(timeout);
    }, [monthKey, walkOrder]);

    const walkDuration = walk ? Math.max(walk.stops.length - 1, 1) * WALK_STEP : 0;

    const summary = useMemo(
        () => {
            const inMonth = weeks.flatMap((week) => week.cells).filter((cell) => cell.inMonth && cell.result);
            const pnls = inMonth.map((cell) => cell.result?.pnl ?? 0);
            return {
                pnl: pnls.reduce((sum, value) => sum + value, 0),
                days: inMonth.length,
                best: pnls.length ? Math.max(...pnls) : 0,
                worst: pnls.length ? Math.min(...pnls) : 0,
                maxAbs: Math.max(1, ...pnls.map(Math.abs)),
            };
        },
        [weeks],
    );

    const dayTrades = useMemo(
        () => (selectedDay ? trades.filter((trade) => trade.openedAt && dateKey(trade.openedAt) === selectedDay) : []),
        [trades, selectedDay],
    );

    const handleShift = useCallback(
        (step: number) => {
            setDirection(step);
            setCurrent(({year, month}) => {
                const next = new Date(year, month + step, 1);
                return {year: next.getFullYear(), month: next.getMonth()};
            });
        },
        [],
    );

    const handlePrev = useCallback(() => handleShift(-1), [handleShift]);
    const handleNext = useCallback(() => handleShift(1), [handleShift]);

    const handleToday = useCallback(
        () => {
            const today = new Date();
            setDirection(0);
            setCurrent({year: today.getFullYear(), month: today.getMonth()});
        },
        [],
    );

    const handleCloseDay = useCallback(
        () => {
            setSelectedDay(null);
        },
        [],
    );

    const toneOf = (pnl: number) => (pnl > 0 ? 'profit' : pnl < 0 ? 'loss' : 'flat');

    return (
        <div className='calendar'>
            <PageHeaderComponent
                title={translate('calendar_title')}
                subtitle={translate('calendar_subtitle')}
                icon={<CalendarIcon size={22}/>}
            />

            <div className='calendar__summary'>
                <div className='calendar__summary-item'>
                    <span className='section-label'>{translate('calendar_month_pnl')}</span>
                    <CountUpComponent value={summary.pnl} format={formatMoney} className={`calendar__summary-value calendar__tone--${toneOf(summary.pnl)}`}/>
                </div>
                <div className='calendar__summary-item'>
                    <span className='section-label'>{translate('calendar_trading_days')}</span>
                    <CountUpComponent value={summary.days} format={formatCount} className='calendar__summary-value'/>
                </div>
                <div className='calendar__summary-item'>
                    <span className='section-label'>{translate('calendar_best_day')}</span>
                    <CountUpComponent value={summary.best} format={formatMoney} className='calendar__summary-value calendar__tone--profit'/>
                </div>
                <div className='calendar__summary-item'>
                    <span className='section-label'>{translate('calendar_worst_day')}</span>
                    <CountUpComponent value={summary.worst} format={formatMoney} className='calendar__summary-value calendar__tone--loss'/>
                </div>
            </div>

            <div className='calendar__board'>
                <div className='calendar__toolbar'>
                    <button type='button' className='calendar__nav calendar__nav--prev' onClick={handlePrev} aria-label={translate('calendar_prev')}>
                        <ChevronRightIcon size={18}/>
                    </button>
                    <AnimatePresence mode='wait' initial={false}>
                        <motion.h3
                            key={`${current.year}-${current.month}`}
                            className='calendar__month'
                            initial={{opacity: 0, y: direction >= 0 ? 10 : -10}}
                            animate={{opacity: 1, y: 0}}
                            exit={{opacity: 0, y: direction >= 0 ? -10 : 10}}
                            transition={{duration: 0.2}}
                        >
                            {translate(`month_${current.month + 1}`)} {current.year}
                        </motion.h3>
                    </AnimatePresence>
                    <button type='button' className='calendar__nav' onClick={handleNext} aria-label={translate('calendar_next')}>
                        <ChevronRightIcon size={18}/>
                    </button>
                    <button type='button' className='calendar__today' onClick={handleToday}>
                        {translate('calendar_today')}
                    </button>
                </div>

                <div className='calendar__scroll' ref={scrollRef}>
                    <div className='calendar__head'>
                        {weekDays.map((day) => (
                            <span key={day}>{translate(`day_short_${day}`)}</span>
                        ))}
                        <span>{translate('calendar_week')}</span>
                    </div>

                    <AnimatePresence mode='wait' initial={false} custom={direction}>
                        <motion.div
                            key={`${current.year}-${current.month}`}
                            className='calendar__grid'
                            initial={{opacity: 0, x: direction * 40}}
                            animate={{opacity: 1, x: 0}}
                            exit={{opacity: 0, x: direction * -40}}
                            transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
                        >
                            {weeks.map((week, w) => (
                                <div key={week.cells[0].key} className='calendar__week'>
                                    {week.cells.map((cell, d) => {
                                        const result = cell.inMonth ? cell.result : null;
                                        const intensity = result ? 0.1 + 0.45 * (Math.abs(result.pnl) / summary.maxAbs) : 0;
                                        const stop = walkOrder[cell.key];
                                        const cellClasses = classNames({
                                            'calendar__cell': true,
                                            'calendar__cell--outside': !cell.inMonth,
                                            'calendar__cell--today': cell.isToday,
                                            'calendar__cell--active': !!result,
                                            [`calendar__cell--${toneOf(result?.pnl ?? 0)}`]: !!result,
                                            // Yaşıl günlər xarakter üstündən keçəndə parıldayır.
                                            'calendar__cell--lit': !!walk && stop !== undefined && (result?.pnl ?? 0) > 0,
                                        });

                                        return (
                                            <motion.button
                                                key={cell.key}
                                                type='button'
                                                className={cellClasses}
                                                style={{
                                                    '--intensity': intensity,
                                                    '--lit-delay': `${WALK_DELAY + (stop ?? 0) * WALK_STEP}s`,
                                                } as CSSProperties}
                                                disabled={!result}
                                                onClick={() => setSelectedDay(cell.key)}
                                                initial={{opacity: 0, scale: 0.85}}
                                                animate={{opacity: 1, scale: 1}}
                                                transition={{delay: (w * 7 + d) * 0.012, duration: 0.3}}
                                                whileHover={result ? {y: -3} : undefined}
                                            >
                                                <span className='calendar__day'>{cell.day}</span>
                                                {result
                                                    ? (
                                                        <>
                                                            <span className='calendar__pnl'>{formatMoney(result.pnl)}</span>
                                                            <span className='calendar__count'>{translate('calendar_trades_count', {count: result.count})}</span>
                                                        </>
                                                    )
                                                    : null
                                                }
                                            </motion.button>
                                        );
                                    })}
                                    <div className={`calendar__week-total calendar__tone--${toneOf(week.pnl)}`}>
                                        <span className='calendar__pnl'>{week.count ? formatMoney(week.pnl) : '—'}</span>
                                        {week.count ? <span className='calendar__count'>{translate('calendar_trades_count', {count: week.count})}</span> : null}
                                    </div>
                                </div>
                            ))}
                        </motion.div>
                    </AnimatePresence>

                    {walk && profile
                        ? (
                            <motion.div
                                key={walk.key}
                                className='calendar__walker'
                                initial={{x: walk.stops[0].x, y: walk.stops[0].y, opacity: 0}}
                                animate={{
                                    x: walk.stops.map((s) => s.x),
                                    y: walk.stops.map((s) => s.y),
                                    opacity: [0, 1, 1, 0],
                                }}
                                transition={{
                                    x: {duration: walkDuration, delay: WALK_DELAY, ease: 'linear'},
                                    y: {duration: walkDuration, delay: WALK_DELAY, ease: 'linear'},
                                    opacity: {
                                        duration: walkDuration + WALK_LINGER,
                                        delay: WALK_DELAY,
                                        times: [0, 0.06, walkDuration / (walkDuration + WALK_LINGER), 1],
                                    },
                                }}
                                aria-hidden='true'
                            >
                                {/* Mövqe (x/y), mərkəzləmə (CSS translate) və addım sıçrayışı ayrı qatlardadır — transform-lar bir-birini əzməsin */}
                                <div className='calendar__walker-anchor'>
                                    <motion.div
                                        animate={{y: [0, -6, 0]}}
                                        transition={{duration: WALK_STEP * 1.6, repeat: Math.ceil(walkDuration / (WALK_STEP * 1.6)), delay: WALK_DELAY}}
                                    >
                                        <MascotComponent gender={profile.gender} mood='happy' size={48} trackPointer={false}/>
                                    </motion.div>
                                </div>
                            </motion.div>
                        )
                        : null
                    }
                </div>
            </div>

            <Drawer
                open={!!selectedDay}
                onClose={handleCloseDay}
                title={selectedDay ? formatDate(selectedDay) : ''}
                width={420}
                className='calendar__drawer'
            >
                {!dayTrades.length
                    ? <EmptyStateComponent title={translate('calendar_day_empty')}/>
                    : (
                        <ul className='calendar__day-list'>
                            {dayTrades.map((trade, index) => (
                                <motion.li
                                    key={trade.id}
                                    className='calendar__day-item'
                                    initial={{opacity: 0, x: 20}}
                                    animate={{opacity: 1, x: 0}}
                                    transition={{delay: index * 0.06}}
                                >
                                    <div>
                                        <b>{trade.instrument ?? '—'}</b>
                                        <span className='calendar__day-meta'>
                                            {formatDateTime(trade.openedAt)}
                                            {trade.setupType ? ` · ${trade.setupType}` : ''}
                                        </span>
                                    </div>
                                    <div className='calendar__day-result'>
                                        <span className={`calendar__tone--${trade.outcome === 'pending' ? 'flat' : toneOf(trade.pnl ?? 0)}`}>
                                            {trade.outcome === 'pending' ? '—' : formatMoney(trade.pnl)}
                                        </span>
                                        <span className='calendar__day-meta'>{translate(outcomeLabelKey[trade.outcome])}</span>
                                    </div>
                                </motion.li>
                            ))}
                        </ul>
                    )
                }
            </Drawer>
        </div>
    );
}

export default CalendarComponent;
