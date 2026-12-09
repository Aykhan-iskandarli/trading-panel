import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {animate, motion, useMotionTemplate, useMotionValue, useReducedMotion} from 'framer-motion';
import classNames from 'classnames';
import {smoothPath} from 'journal/core/helpers/chart';
import {formatMoney, formatPercent} from 'journal/core/helpers/format';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import {IMascotMood} from 'journal/core/shared/mascot/mascot';
import useLocalization from 'journal/assets/lang';
import {IEquityMountain} from '../../dashboard.d';
import './equity-mountain.style.scss';

const WIDTH = 600;
const HEIGHT = 260;
const TOP_PAD = 58;
const BOTTOM_PAD = 16;
const SIDE_PAD = 40;
const CLIMB_SECONDS = 2.8;
const WORRY_DRAWDOWN = 10;

// Arxa plandakı dekorativ silsilələr (datadan asılı deyil)
const backRanges = [
    'M0 260 L0 190 L70 140 L130 175 L200 110 L270 165 L340 120 L410 160 L480 95 L545 150 L600 125 L600 260 Z',
    'M0 260 L0 215 L90 175 L160 205 L240 160 L320 200 L400 170 L470 205 L560 165 L600 185 L600 260 Z',
];

const stars = [
    {x: 6, y: 10, delay: 0},
    {x: 22, y: 22, delay: 1.2},
    {x: 41, y: 8, delay: 0.6},
    {x: 63, y: 16, delay: 1.8},
    {x: 86, y: 9, delay: 0.3},
    {x: 94, y: 26, delay: 2.2},
];

// Equity əyrisi dağa çevrilir: xarakter başlanğıcdan bugünkü nöqtəyə qədər dırmaşır.
// Zirvə — bütün zamanların ən yüksək equity-si. Aylıq hədəf varsa, üfüqi xətt və bayraqla görünür.
function EquityMountainComponent({points, gender, targetEquity}: IEquityMountain) {

    const translate = useLocalization();
    const id = useId().replace(/:/g, '');
    const reduceMotion = useReducedMotion();
    const ridgeRef = useRef<SVGPathElement>(null);

    const chart = useMemo(
        () => {
            const values = points.map((i) => i.value);
            const peak = Math.max(...values);
            const max = Math.max(peak, targetEquity ?? peak, 0);
            const min = Math.min(0, ...values);
            const range = max - min || 1;
            const toY = (value: number) => TOP_PAD + (1 - (value - min) / range) * (HEIGHT - TOP_PAD - BOTTOM_PAD);
            // Kənarlardan içəri çəkilir ki, xarakter son nöqtədə kartdan çıxmasın.
            const coords = points.map((point, index): [number, number] => [
                SIDE_PAD + (index / Math.max(points.length - 1, 1)) * (WIDTH - SIDE_PAD * 2),
                toY(point.value),
            ]);
            // Zirvə bir neçə dəfə təkrarlanıbsa, ən sonuncusu (ən təzəsi) götürülür.
            const peakIndex = values.lastIndexOf(peak);
            const ridge = smoothPath(coords);
            const [firstX, firstY] = coords[0];
            const lastY = coords[coords.length - 1][1];
            return {
                coords,
                ridge,
                // Dağın ətəkləri kənara qədər uzanır; ridge isə (xarakterin yolu) nöqtələr arasındadır.
                area: `M 0 ${firstY} L ${firstX} ${firstY} ${ridge.replace(/^M [^C]+/, '')} L ${WIDTH} ${lastY} L ${WIDTH} ${HEIGHT} L 0 ${HEIGHT} Z`,
                peak,
                peakCoord: coords[peakIndex],
                last: values[values.length - 1],
                lastCoord: coords[coords.length - 1],
                targetY: targetEquity !== null ? toY(targetEquity) : null,
            };
        },
        [points, targetEquity],
    );

    const atPeak = chart.peak > 0 && chart.last >= chart.peak;
    const drawdown = Math.max(0, chart.peak - chart.last);
    const drawdownPct = chart.peak > 0 ? (drawdown / chart.peak) * 100 : 0;
    const targetReached = targetEquity !== null && chart.last >= targetEquity;

    // Dırmaşma: xarakter ridge path-i boyunca başlanğıcdan son nöqtəyə gedir.
    const climberX = useMotionValue(0);
    const climberY = useMotionValue((chart.coords[0]?.[1] ?? HEIGHT) / HEIGHT * 100);
    const left = useMotionTemplate`${climberX}%`;
    const top = useMotionTemplate`${climberY}%`;
    const [arrived, setArrived] = useState<boolean>(false);

    useEffect(() => {
        const path = ridgeRef.current;
        if (!path) {
            return;
        }
        const length = path.getTotalLength();
        const place = (progress: number) => {
            const point = path.getPointAtLength(progress * length);
            climberX.set((point.x / WIDTH) * 100);
            climberY.set((point.y / HEIGHT) * 100);
        };
        if (reduceMotion) {
            place(1);
            setArrived(true);
            return;
        }
        setArrived(false);
        const controls = animate(0, 1, {
            duration: CLIMB_SECONDS,
            delay: 0.4,
            ease: [0.45, 0, 0.25, 1],
            onUpdate: place,
            onComplete: () => setArrived(true),
        });
        return () => controls.stop();
    }, [chart.ridge, reduceMotion, climberX, climberY]);

    const mood: IMascotMood = !arrived
        ? 'focus'
        : atPeak
            ? 'excited'
            : drawdownPct > WORRY_DRAWDOWN ? 'worried' : 'idle';

    const toPercent = ([x, y]: [number, number]) => ({left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%`});

    return (
        <div className='equity-mountain'>
            <div className='equity-mountain__status'>
                {atPeak
                    ? <span className='equity-mountain__chip equity-mountain__chip--peak'>{translate('mountain_new_peak')}</span>
                    : (
                        <span className='equity-mountain__chip'>
                            {translate('mountain_to_peak', {amount: formatMoney(drawdown, false), pct: formatPercent(drawdownPct)})}
                        </span>
                    )
                }
                {targetEquity !== null
                    ? (
                        <span className={classNames('equity-mountain__chip', 'equity-mountain__chip--target', {'equity-mountain__chip--done': targetReached})}>
                            {translate(targetReached ? 'mountain_target_done' : 'mountain_target_left', {amount: formatMoney(Math.max(0, targetEquity - chart.last), false)})}
                        </span>
                    )
                    : null
                }
            </div>

            <div className='equity-mountain__scene'>
                <svg className='equity-mountain__svg' viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio='none' aria-hidden='true'>
                    <defs>
                        <linearGradient id={`${id}-sky`} x1='0' y1='0' x2='0' y2='1'>
                            <stop offset='0%' stopColor='rgba(13, 128, 242, 0.12)'/>
                            <stop offset='100%' stopColor='rgba(13, 128, 242, 0)'/>
                        </linearGradient>
                        <linearGradient id={`${id}-rock`} x1='0' y1='0' x2='0' y2='1'>
                            <stop offset='0%' stopColor='#1d4ed8' stopOpacity={0.55}/>
                            <stop offset='55%' stopColor='#0f2552' stopOpacity={0.8}/>
                            <stop offset='100%' stopColor='#070b15' stopOpacity={1}/>
                        </linearGradient>
                        <linearGradient id={`${id}-ridge`} x1='0' y1='0' x2='1' y2='0'>
                            <stop offset='0%' stopColor='#1d5cff'/>
                            <stop offset='100%' stopColor='#22c3ff'/>
                        </linearGradient>
                    </defs>

                    <rect x={0} y={0} width={WIDTH} height={HEIGHT} fill={`url(#${id}-sky)`}/>
                    {backRanges.map((d, index) => (
                        <path key={d} d={d} fill={index ? 'rgba(13, 128, 242, 0.07)' : 'rgba(34, 195, 255, 0.04)'}/>
                    ))}

                    <motion.path
                        d={chart.area}
                        fill={`url(#${id}-rock)`}
                        initial={{opacity: 0, y: 30}}
                        animate={{opacity: 1, y: 0}}
                        transition={{duration: 0.8, ease: [0.16, 1, 0.3, 1]}}
                    />
                    <motion.path
                        ref={ridgeRef}
                        d={chart.ridge}
                        fill='none'
                        stroke={`url(#${id}-ridge)`}
                        strokeWidth={2.5}
                        strokeLinecap='round'
                        vectorEffect='non-scaling-stroke'
                        className='equity-mountain__ridge'
                        initial={{pathLength: 0}}
                        animate={{pathLength: 1}}
                        transition={{duration: CLIMB_SECONDS, delay: 0.4, ease: [0.45, 0, 0.25, 1]}}
                    />

                    {chart.targetY !== null
                        ? (
                            <line
                                x1={0}
                                x2={WIDTH}
                                y1={chart.targetY}
                                y2={chart.targetY}
                                className={classNames('equity-mountain__target-line', {'equity-mountain__target-line--done': targetReached})}
                                vectorEffect='non-scaling-stroke'
                            />
                        )
                        : null
                    }

                    {/* Drawdown-da xarakter zirvəyə kəndirlə bağlıdır */}
                    {arrived && !atPeak
                        ? (
                            <motion.line
                                x1={chart.peakCoord[0]}
                                y1={chart.peakCoord[1]}
                                x2={chart.lastCoord[0]}
                                y2={chart.lastCoord[1] - 20}
                                stroke='#fbbf24'
                                strokeWidth={1.5}
                                strokeDasharray='4 4'
                                vectorEffect='non-scaling-stroke'
                                initial={{pathLength: 0, opacity: 0}}
                                animate={{pathLength: 1, opacity: 0.8}}
                                transition={{duration: 0.6}}
                            />
                        )
                        : null
                    }
                </svg>

                {stars.map((star) => (
                    <motion.span
                        key={star.x}
                        className='equity-mountain__star'
                        style={{left: `${star.x}%`, top: `${star.y}%`}}
                        animate={{opacity: [0.2, 1, 0.2]}}
                        transition={{duration: 2.6, delay: star.delay, repeat: Infinity}}
                    />
                ))}

                {chart.peak > 0
                    ? (
                        <div className='equity-mountain__flag' style={toPercent(chart.peakCoord)}>
                            <motion.div
                                className='equity-mountain__flag-inner'
                                initial={{scaleY: 0, opacity: 0}}
                                animate={{scaleY: 1, opacity: 1}}
                                transition={{delay: 0.6, type: 'spring', stiffness: 220, damping: 16}}
                            >
                            <svg width={30} height={34} viewBox='0 0 30 34' aria-hidden='true'>
                                <line x1={2} y1={34} x2={2} y2={2} stroke='#e2e8f0' strokeWidth={2} strokeLinecap='round'/>
                                <path className='equity-mountain__cloth' fill='#22c3ff' d='M2 2 Q11 -1 22 5 Q11 10 2 12 Z'/>
                            </svg>
                                <span className='equity-mountain__flag-label'>{formatMoney(chart.peak)}</span>
                            </motion.div>
                        </div>
                    )
                    : null
                }

                {chart.targetY !== null && targetEquity !== null
                    ? (
                        <div className='equity-mountain__target' style={{top: `${(chart.targetY / HEIGHT) * 100}%`}}>
                            {translate('mountain_target')}: {formatMoney(targetEquity)}
                        </div>
                    )
                    : null
                }

                <motion.div className='equity-mountain__climber' style={{left, top}}>
                    <motion.div
                        animate={arrived ? {y: 0, rotate: 0} : {y: [0, -6, 0], rotate: [-3, 3, -3]}}
                        transition={arrived ? {duration: 0.3} : {duration: 0.42, repeat: Infinity}}
                    >
                        <MascotComponent gender={gender} mood={mood} size={66} label={translate('mascot_label')}/>
                    </motion.div>
                </motion.div>
            </div>
        </div>
    );
}

export default EquityMountainComponent;
