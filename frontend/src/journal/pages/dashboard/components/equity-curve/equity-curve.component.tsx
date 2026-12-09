import {MouseEvent, useCallback, useId, useMemo, useState} from 'react';
import {Segmented} from 'antd';
import {AnimatePresence, motion} from 'framer-motion';
import {useStore} from 'journal/store/store.config';
import {formatDate, formatMoney} from 'journal/core/helpers/format';
import {smoothPath} from 'journal/core/helpers/chart';
import CardComponent from 'journal/core/shared/card/card.component';
import EmptyStateComponent from 'journal/core/shared/empty-state/empty-state.component';
import useLocalization from 'journal/assets/lang';
import TrendingUpIcon from 'journal/assets/images/icons/trending-up.icon';
import EquityMountainComponent from '../equity-mountain/equity-mountain.component';
import {IEquityCurve, IEquityView} from '../../dashboard.d';
import './equity-curve.style.scss';

const WIDTH = 600;
const HEIGHT = 220;
const PAD = 14;

function EquityCurveComponent({points, monthlyTarget, monthStartEquity}: IEquityCurve) {

    const translate = useLocalization();
    const profile = useStore('profile');
    const [view, setView] = useState<IEquityView>('mountain');
    const id = useId().replace(/:/g, '');
    const [hoverIndex, setHoverIndex] = useState<number | null>(null);

    const chart = useMemo(
        () => {
            const values = points.map((i) => i.value);
            const max = Math.max(0, ...values);
            const min = Math.min(0, ...values);
            const range = max - min || 1;
            const toY = (value: number) => PAD + (1 - (value - min) / range) * (HEIGHT - PAD * 2);
            const coords = points.map((point, index): [number, number] => [
                (index / Math.max(points.length - 1, 1)) * WIDTH,
                toY(point.value),
            ]);
            const line = smoothPath(coords);
            return {
                coords,
                line,
                area: `${line} L ${WIDTH} ${HEIGHT} L 0 ${HEIGHT} Z`,
                zeroY: toY(0),
                max,
                min,
            };
        },
        [points],
    );

    const handleMouseMove = useCallback(
        (event: MouseEvent<HTMLDivElement>) => {
            const rect = event.currentTarget.getBoundingClientRect();
            const ratio = (event.clientX - rect.left) / rect.width;
            setHoverIndex(Math.round(ratio * (points.length - 1)));
        },
        [points.length],
    );

    const handleViewChange = useCallback(
        (value: IEquityView) => {
            setView(value);
        },
        [],
    );

    const handleMouseLeave = useCallback(
        () => {
            setHoverIndex(null);
        },
        [],
    );

    const last = points[points.length - 1]?.value ?? 0;
    const tone = last >= 0 ? 'profit' : 'loss';
    const hovered = hoverIndex !== null ? points[hoverIndex] : null;
    const hoveredCoord = hoverIndex !== null ? chart.coords[hoverIndex] : null;

    return (
        <CardComponent
            title={translate('dashboard_equity')}
            icon={<TrendingUpIcon size={18}/>}
            delay={0.1}
            extra={(
                <div className='equity-curve__extra'>
                    <span className={`equity-curve__total equity-curve__total--${tone}`}>{formatMoney(last)}</span>
                    <Segmented
                        size='small'
                        value={view}
                        onChange={handleViewChange}
                        options={[
                            {value: 'mountain', label: translate('mountain_view')},
                            {value: 'curve', label: translate('curve_view')},
                        ]}
                    />
                </div>
            )}
        >
            {points.length < 2
                ? <EmptyStateComponent icon={<TrendingUpIcon size={26}/>} title={translate('dashboard_equity_empty')}/>
                : view === 'mountain' && profile
                    ? (
                        <EquityMountainComponent
                            points={points}
                            gender={profile.gender}
                            targetEquity={monthlyTarget !== null ? monthStartEquity + monthlyTarget : null}
                        />
                    )
                    : (
                    <div className='equity-curve' onMouseMove={handleMouseMove} onMouseLeave={handleMouseLeave}>
                        <span className='equity-curve__axis equity-curve__axis--max'>{formatMoney(chart.max)}</span>
                        <span className='equity-curve__axis equity-curve__axis--min'>{formatMoney(chart.min)}</span>

                        <svg className='equity-curve__svg' viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio='none' aria-hidden='true'>
                            <defs>
                                <linearGradient id={`${id}-line`} x1='0' y1='0' x2='1' y2='0'>
                                    <stop offset='0%' stopColor='#1d5cff'/>
                                    <stop offset='100%' stopColor='#22c3ff'/>
                                </linearGradient>
                                <linearGradient id={`${id}-area`} x1='0' y1='0' x2='0' y2='1'>
                                    <stop offset='0%' stopColor='rgba(34, 195, 255, 0.35)'/>
                                    <stop offset='100%' stopColor='rgba(34, 195, 255, 0)'/>
                                </linearGradient>
                            </defs>
                            <line
                                x1={0}
                                x2={WIDTH}
                                y1={chart.zeroY}
                                y2={chart.zeroY}
                                stroke='rgba(255, 255, 255, 0.15)'
                                strokeDasharray='4 6'
                                vectorEffect='non-scaling-stroke'
                            />
                            <motion.path
                                d={chart.area}
                                fill={`url(#${id}-area)`}
                                initial={{opacity: 0}}
                                whileInView={{opacity: 1}}
                                viewport={{once: true}}
                                transition={{delay: 0.6, duration: 0.8}}
                            />
                            <motion.path
                                d={chart.line}
                                fill='none'
                                stroke={`url(#${id}-line)`}
                                strokeWidth={2.5}
                                strokeLinecap='round'
                                vectorEffect='non-scaling-stroke'
                                className='equity-curve__line'
                                initial={{pathLength: 0}}
                                whileInView={{pathLength: 1}}
                                viewport={{once: true}}
                                transition={{duration: 1.6, ease: [0.65, 0, 0.35, 1]}}
                            />
                        </svg>

                        <AnimatePresence>
                            {hovered && hoveredCoord
                                ? (
                                    <motion.div
                                        key='hover'
                                        className='equity-curve__hover'
                                        style={{left: `${(hoveredCoord[0] / WIDTH) * 100}%`}}
                                        initial={{opacity: 0}}
                                        animate={{opacity: 1}}
                                        exit={{opacity: 0}}
                                    >
                                        <span className='equity-curve__crosshair'/>
                                        <span className='equity-curve__dot' style={{top: `${(hoveredCoord[1] / HEIGHT) * 100}%`}}/>
                                        <span className={`equity-curve__tooltip${hoveredCoord[0] / WIDTH > 0.6 ? ' equity-curve__tooltip--flip' : ''}`}>
                                            <b className={`equity-curve__total--${hovered.value >= 0 ? 'profit' : 'loss'}`}>{formatMoney(hovered.value)}</b>
                                            <span>{hovered.trade?.instrument ?? '—'} · {formatDate(hovered.date)}</span>
                                        </span>
                                    </motion.div>
                                )
                                : null
                            }
                        </AnimatePresence>
                    </div>
                )
            }
        </CardComponent>
    );
}

export default EquityCurveComponent;
