import {AnimatePresence, motion} from 'framer-motion';
import {IMascotEffects} from './mascot-effects';

const sparkle = (x: number, y: number, r: number) =>
    `M ${x} ${y - r} Q ${x} ${y} ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} Q ${x} ${y} ${x - r} ${y} Q ${x} ${y} ${x} ${y - r} Z`;

const sparkles = [
    {x: 34, y: 58, r: 7, delay: 0},
    {x: 168, y: 44, r: 9, delay: 0.35},
    {x: 176, y: 104, r: 6, delay: 0.7},
    {x: 26, y: 120, r: 5, delay: 1},
];

const zzz = [
    {x: 148, y: 62, size: 12, delay: 0},
    {x: 158, y: 50, size: 15, delay: 0.8},
    {x: 170, y: 38, size: 18, delay: 1.6},
];

const drop = (x: number, y: number) =>
    `M ${x} ${y} C ${x - 3.5} ${y + 6} ${x - 3.5} ${y + 10} ${x} ${y + 10} C ${x + 3.5} ${y + 10} ${x + 3.5} ${y + 6} ${x} ${y} Z`;

// Mood-a görə üzün ətrafında görünən kiçik effektlər: parıltı, göz yaşı, tər, "zzz".
function MascotEffectsComponent({mood}: IMascotEffects) {

    const sparkling = mood === 'happy' || mood === 'excited' || mood === 'greet';

    return (
        <g pointerEvents='none'>
            <AnimatePresence>
                {sparkling
                    ? sparkles.map((item) => (
                        <motion.path
                            key={`sparkle-${item.x}`}
                            d={sparkle(item.x, item.y, item.r)}
                            fill={item.delay > 0.5 ? '#22c3ff' : '#fcd34d'}
                            initial={{scale: 0, opacity: 0}}
                            animate={{scale: [0, 1, 0], opacity: [0, 1, 0], rotate: [0, 90]}}
                            exit={{scale: 0, opacity: 0}}
                            transition={{duration: 1.4, delay: item.delay, repeat: Infinity, repeatDelay: 0.4}}
                        />
                    ))
                    : null
                }

                {mood === 'sad'
                    ? [76, 124].map((x, index) => (
                        <motion.path
                            key={`tear-${x}`}
                            d={drop(x, 116)}
                            fill='#7dd3fc'
                            initial={{y: 0, opacity: 0}}
                            animate={{y: [0, 6, 30], opacity: [0, 1, 0]}}
                            exit={{opacity: 0}}
                            transition={{duration: 1.6, delay: index * 0.9, repeat: Infinity, repeatDelay: 0.8, ease: 'easeIn'}}
                        />
                    ))
                    : null
                }

                {mood === 'worried'
                    ? (
                        <motion.path
                            key='sweat'
                            d={drop(150, 70)}
                            fill='#7dd3fc'
                            initial={{y: 0, opacity: 0}}
                            animate={{y: [0, 4, 18], opacity: [0, 1, 0]}}
                            exit={{opacity: 0}}
                            transition={{duration: 1.8, repeat: Infinity, repeatDelay: 0.5}}
                        />
                    )
                    : null
                }

                {mood === 'sleepy'
                    ? zzz.map((item) => (
                        <motion.text
                            key={`z-${item.x}`}
                            x={item.x}
                            y={item.y}
                            fontSize={item.size}
                            fontWeight={800}
                            fill='#93c5fd'
                            initial={{opacity: 0, y: 0}}
                            animate={{opacity: [0, 1, 0], y: [0, -14], x: [0, 6]}}
                            exit={{opacity: 0}}
                            transition={{duration: 2.4, delay: item.delay, repeat: Infinity}}
                        >
                            z
                        </motion.text>
                    ))
                    : null
                }
            </AnimatePresence>
        </g>
    );
}

export default MascotEffectsComponent;
