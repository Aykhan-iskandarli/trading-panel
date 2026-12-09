import {useEffect, useId, useRef, useState} from 'react';
import {AnimatePresence, motion, TargetAndTransition, useTransform} from 'framer-motion';
import classNames from 'classnames';
import {browPath, celebrateMoods, mascotFaces, mascotLooks, wavingMoods} from './mascot.config';
import usePointerGaze from './use-pointer-gaze';
import useBlink from './use-blink';
import MascotEyeComponent from './mascot-eye.component';
import MascotHairComponent from './mascot-hair.component';
import MascotEffectsComponent from './mascot-effects.component';
import MascotConfettiComponent from './mascot-confetti.component';
import MascotWeatherComponent from './mascot-weather.component';
import MascotAccessoryComponent from './mascot-accessory.component';
import {IMascot, IMascotMood} from './mascot';
import './mascot.style.scss';

// Bütün bədənin mood-a görə hərəkəti (tullanma, titrəmə, çiyin çəkmə).
const bodyMotion: Record<IMascotMood, TargetAndTransition> = {
    idle: {y: 0, x: 0},
    greet: {y: [0, -4, 0], x: 0, transition: {duration: 0.9, repeat: Infinity, ease: 'easeInOut'}},
    happy: {y: [0, -7, 0], x: 0, transition: {duration: 0.8, repeat: Infinity, ease: 'easeInOut'}},
    excited: {y: [0, -12, 0], x: 0, transition: {duration: 0.55, repeat: Infinity, ease: 'easeOut'}},
    neutral: {y: [0, -5, 0, 0], x: 0, transition: {duration: 1.6, repeat: Infinity, times: [0, 0.2, 0.4, 1]}},
    sad: {y: 3, x: 0},
    worried: {x: [-0.7, 0.7, -0.7], y: 0, transition: {duration: 0.18, repeat: Infinity}},
    sleepy: {y: [2, 4, 2], x: 0, transition: {duration: 3.2, repeat: Infinity, ease: 'easeInOut'}},
    focus: {y: 0, x: 0},
    skeptical: {y: 0, x: 0},
    // 4 saniyə nəfəs al, 6 saniyə nəfəs ver
    calm: {y: [0, -4, 0], x: 0, transition: {duration: 10, times: [0, 0.4, 1], repeat: Infinity, ease: 'easeInOut'}},
};

function MascotComponent({
    gender,
    mood = 'idle',
    weather = null,
    accessory = null,
    size = 200,
    trackPointer = true,
    className,
    label,
}: IMascot) {

    const rootRef = useRef<HTMLDivElement>(null);
    const prefix = `m${useId().replace(/:/g, '')}`;
    const look = mascotLooks[gender];
    const face = mascotFaces[mood];

    const gaze = usePointerGaze(rootRef, trackPointer && mood !== 'sleepy');
    const blinking = useBlink(mood !== 'sleepy');

    const headX = useTransform(gaze.x, (v) => v * 5);
    const headTurn = useTransform(gaze.x, (v) => v * 4);
    const headLift = useTransform(gaze.y, (v) => v * 2.5);
    const hairX = useTransform(gaze.x, (v) => v * 1.6);
    const earX = useTransform(gaze.x, (v) => v * -1.2);

    // Hər "sevinc" mood-una keçid yeni konfetti partlayışıdır.
    const [burst, setBurst] = useState<number>(0);
    useEffect(() => {
        if (celebrateMoods.includes(mood)) {
            setBurst((value) => value + 1);
        }
    }, [mood]);

    // Kubok tutanda əl onsuz da qalxıb — ikinci əl yelləməsin.
    const waving = wavingMoods.includes(mood) && accessory !== 'trophy';
    const upperLid = blinking ? 1 : face.upperLid;
    const headAnimate = {y: face.headY, rotate: face.headTilt};
    const headTransition = {type: 'spring' as const, stiffness: 120, damping: 14};

    const rootClasses = classNames({
        mascot: true,
        [`mascot--${mood}`]: true,
        [`mascot--weather-${weather}`]: !!weather,
        [`${className}`]: !!className,
    });

    return (
        <div
            ref={rootRef}
            className={rootClasses}
            style={{width: size, height: size * 1.2}}
            role='img'
            aria-label={label ?? mood}
        >
            <span className='mascot__aura' aria-hidden='true'/>

            <motion.svg
                className='mascot__svg'
                viewBox='0 0 200 240'
                width='100%'
                height='100%'
                initial={{scale: 0.6, opacity: 0, y: 30}}
                animate={{scale: 1, opacity: 1, y: 0}}
                transition={{type: 'spring', stiffness: 160, damping: 16}}
            >
                <defs>
                    <radialGradient id={`${prefix}-skin`} cx='45%' cy='38%' r='70%'>
                        <stop offset='0%' stopColor={look.skinLight}/>
                        <stop offset='60%' stopColor={look.skin}/>
                        <stop offset='100%' stopColor={look.skinShadow}/>
                    </radialGradient>
                    <linearGradient id={`${prefix}-hoodie`} x1='0' y1='0' x2='0' y2='1'>
                        <stop offset='0%' stopColor='#1d2a48'/>
                        <stop offset='100%' stopColor='#0d1426'/>
                    </linearGradient>
                    <linearGradient id={`${prefix}-brand`} x1='0' y1='0' x2='0' y2='1'>
                        <stop offset='0%' stopColor='#1d5cff'/>
                        <stop offset='100%' stopColor='#22c3ff'/>
                    </linearGradient>
                    <filter id={`${prefix}-glow`} x='-50%' y='-50%' width='200%' height='200%'>
                        <feGaussianBlur stdDeviation='1.6' result='blur'/>
                        <feMerge>
                            <feMergeNode in='blur'/>
                            <feMergeNode in='SourceGraphic'/>
                        </feMerge>
                    </filter>
                    <clipPath id={`${prefix}-mouth`}>
                        <motion.path d={face.mouth} initial={false} animate={{d: face.mouth}} transition={{duration: 0.35}}/>
                    </clipPath>
                </defs>

                <motion.g animate={bodyMotion[mood]}>
                    {/* Arxa saç başla birlikdə hərəkət edir, amma bədənin arxasında qalır */}
                    <motion.g initial={false} animate={headAnimate} transition={headTransition}>
                        <motion.g style={{x: headX, rotate: headTurn}}>
                            <MascotHairComponent gender={gender} layer='back' look={look}/>
                        </motion.g>
                    </motion.g>

                    <MascotWeatherComponent weather={weather} layer='back' prefix={prefix}/>

                    {/* Bədən — yavaş nəfəs alır */}
                    <motion.g
                        style={{originY: 1}}
                        animate={{scaleY: [1, 1.018, 1]}}
                        transition={{duration: 3.4, repeat: Infinity, ease: 'easeInOut'}}
                    >
                        <path d='M86 158 L86 192 C92 198 108 198 114 192 L114 158 Z' fill={look.skinShadow}/>
                        <path
                            d='M18 240 C20 212 40 196 72 190 C82 199 118 199 128 190 C160 196 180 212 182 240 Z'
                            fill={`url(#${prefix}-hoodie)`}
                            stroke='rgba(13, 128, 242, 0.35)'
                            strokeWidth={1}
                        />
                        <path d='M70 189 C80 205 120 205 130 189 C124 197 112 201 100 201 C88 201 76 197 70 189 Z' fill='#0a1020'/>
                        <path d='M91 201 L89 222 M109 201 L111 222' stroke='#8fb8ff' strokeWidth={1.6} strokeLinecap='round'/>
                        <circle cx={89} cy={223} r={1.8} fill='#cfe1ff'/>
                        <circle cx={111} cy={223} r={1.8} fill='#cfe1ff'/>
                        <g filter={`url(#${prefix}-glow)`}>
                            <circle cx={100} cy={226} r={7.5} fill='#05070d' stroke={`url(#${prefix}-brand)`} strokeWidth={1.4}/>
                            <path
                                d='M97 222.5 H102.5 L98 226 H102.5 L97.5 229.5 H103'
                                fill='none'
                                stroke={`url(#${prefix}-brand)`}
                                strokeWidth={1.3}
                                strokeLinecap='round'
                                strokeLinejoin='round'
                            />
                        </g>
                    </motion.g>

                    <MascotAccessoryComponent accessory={accessory} layer='body' look={look} prefix={prefix}/>

                    {/* Salamlaşanda qaldırılan əl */}
                    <AnimatePresence>
                        {waving
                            ? (
                                <motion.g
                                    key='arm'
                                    initial={{y: 70, opacity: 0}}
                                    animate={{y: 0, opacity: 1}}
                                    exit={{y: 70, opacity: 0}}
                                    transition={{type: 'spring', stiffness: 200, damping: 18}}
                                >
                                    <motion.g
                                        style={{originX: 0.2, originY: 1}}
                                        animate={{rotate: [0, 16, -6, 16, 0]}}
                                        transition={{duration: 1.2, repeat: Infinity, ease: 'easeInOut'}}
                                    >
                                        <path d='M146 240 C148 214 158 190 170 170 L188 176 C180 196 174 218 172 240 Z' fill={`url(#${prefix}-hoodie)`} stroke='rgba(13, 128, 242, 0.35)' strokeWidth={1}/>
                                        <ellipse cx={179} cy={172} rx={12} ry={5} fill='#24345a'/>
                                        <path
                                            d='M170 162 C168 150 170 138 176 136 C178 135 180 137 180 140 L181 133 C182 129 187 129 187 133 L187 138 C188 134 193 134 193 138 L192 152 C192 162 188 169 180 169 C175 169 171 166 170 162 Z'
                                            fill={`url(#${prefix}-skin)`}
                                        />
                                        <path d='M170 158 C164 154 160 156 162 160 C164 164 168 166 171 165 Z' fill={look.skin}/>
                                        <path d='M181 142 L181 150 M187 140 L187 150' stroke={look.skinShadow} strokeWidth={1} strokeLinecap='round'/>
                                    </motion.g>
                                </motion.g>
                            )
                            : null
                        }
                    </AnimatePresence>

                    {/* Baş */}
                    <motion.g initial={false} animate={headAnimate} transition={headTransition}>
                        <motion.g style={{x: headX, y: headLift, rotate: headTurn}}>
                            <motion.g style={{x: earX}}>
                                <ellipse cx={44} cy={108} rx={7} ry={12} fill={look.skin}/>
                                <ellipse cx={156} cy={108} rx={7} ry={12} fill={look.skin}/>
                                <path d='M45 102 C41 106 42 112 46 115' fill='none' stroke={look.skinShadow} strokeWidth={1.4} strokeLinecap='round'/>
                                <path d='M155 102 C159 106 158 112 154 115' fill='none' stroke={look.skinShadow} strokeWidth={1.4} strokeLinecap='round'/>
                            </motion.g>

                            <path d={look.face} fill={`url(#${prefix}-skin)`}/>

                            {gender === 'male'
                                ? <path d='M58 138 C66 160 84 171 100 171 C116 171 134 160 142 138 C132 155 116 163 100 163 C84 163 68 155 58 138 Z' fill='#3b2a22' opacity={0.14}/>
                                : null
                            }

                            <motion.ellipse cx={72} cy={128} rx={10} ry={6} fill='#ff6b81' initial={false} animate={{opacity: face.blush}}/>
                            <motion.ellipse cx={128} cy={128} rx={10} ry={6} fill='#ff6b81' initial={false} animate={{opacity: face.blush}}/>

                            <path
                                d='M101 110 C100 118 105 124 105 127 C103 131 97 131 95 129'
                                fill='none'
                                stroke={look.skinShadow}
                                strokeWidth={2.2}
                                strokeLinecap='round'
                                strokeLinejoin='round'
                            />

                            {/* Ağız: dodaq forması + dişlər + dil, hamısı ağız formasına kəsilir */}
                            <motion.path
                                initial={false}
                                d={face.mouth}
                                animate={{d: face.mouth}}
                                transition={{duration: 0.35}}
                                fill='#5c1a26'
                                stroke={gender === 'female' ? '#c4566a' : '#8e4a3c'}
                                strokeWidth={gender === 'female' ? 2 : 1.2}
                                strokeLinejoin='round'
                            />
                            <g clipPath={`url(#${prefix}-mouth)`}>
                                <motion.rect x={80} y={130} width={40} height={10} fill='#fbfbfb' initial={false} animate={{opacity: face.teeth ? 1 : 0}}/>
                                <ellipse cx={100} cy={156} rx={11} ry={7} fill='#e2627a'/>
                            </g>

                            <MascotEyeComponent
                                cx={80}
                                cy={108}
                                side='left'
                                look={look}
                                upperLid={upperLid}
                                lowerLid={face.lowerLid}
                                blinking={blinking}
                                gaze={gaze}
                                lashes={gender === 'female'}
                            />
                            <MascotEyeComponent
                                cx={120}
                                cy={108}
                                side='right'
                                look={look}
                                upperLid={upperLid}
                                lowerLid={face.lowerLid}
                                blinking={blinking}
                                gaze={gaze}
                                lashes={gender === 'female'}
                            />

                            <motion.path
                                fill='none'
                                stroke={look.hair}
                                strokeWidth={look.browWidth}
                                strokeLinecap='round'
                                initial={false}
                                d={browPath('left', face.browY, face.browTilt)}
                                animate={{d: browPath('left', face.browY, face.browTilt)}}
                                transition={{duration: 0.3, ease: 'easeOut'}}
                            />
                            <motion.path
                                fill='none'
                                stroke={look.hair}
                                strokeWidth={look.browWidth}
                                strokeLinecap='round'
                                initial={false}
                                d={browPath('right', face.browY + (face.browSkew ?? 0), face.browTilt)}
                                animate={{d: browPath('right', face.browY + (face.browSkew ?? 0), face.browTilt)}}
                                transition={{duration: 0.3, ease: 'easeOut'}}
                            />

                            <motion.g style={{x: hairX}}>
                                <MascotHairComponent gender={gender} layer='front' look={look}/>
                            </motion.g>

                            {gender === 'female'
                                ? (
                                    <g filter={`url(#${prefix}-glow)`}>
                                        <circle cx={44} cy={123} r={2.6} fill='#22c3ff'/>
                                        <circle cx={156} cy={123} r={2.6} fill='#22c3ff'/>
                                    </g>
                                )
                                : null
                            }

                            <MascotAccessoryComponent accessory={accessory} layer='head' look={look} prefix={prefix}/>
                            <MascotEffectsComponent mood={mood}/>
                            <MascotWeatherComponent weather={weather} layer='front' prefix={prefix}/>
                        </motion.g>
                    </motion.g>
                </motion.g>
            </motion.svg>

            {burst > 0 ? <MascotConfettiComponent key={burst}/> : null}
        </div>
    );
}

export default MascotComponent;
