import {AnimatePresence, motion} from 'framer-motion';
import {IMascotWeatherLayer} from './mascot-weather';

const flames = [
    {x: 30, h: 70, delay: 0},
    {x: 52, h: 96, delay: 0.25},
    {x: 148, h: 96, delay: 0.1},
    {x: 170, h: 70, delay: 0.35},
];

const flame = (x: number, h: number) =>
    `M ${x - 14} 240 C ${x - 16} ${240 - h * 0.5} ${x - 4} ${240 - h * 0.7} ${x} ${240 - h} C ${x + 4} ${240 - h * 0.7} ${x + 16} ${240 - h * 0.5} ${x + 14} 240 Z`;

const drops = [64, 82, 100, 118, 136];

// `back` qatı bədənin arxasında (alov), `front` qatı başın üstündə (bulud, günəş).
function MascotWeatherComponent({weather, layer, prefix}: IMascotWeatherLayer) {

    if (layer === 'back') {
        return (
            <AnimatePresence>
                {weather === 'fire'
                    ? (
                        <motion.g
                            key='fire'
                            initial={{opacity: 0, scale: 0.6}}
                            animate={{opacity: 1, scale: 1}}
                            exit={{opacity: 0, scale: 0.6}}
                            style={{originX: 0.5, originY: 1}}
                            filter={`url(#${prefix}-glow)`}
                        >
                            <defs>
                                <linearGradient id={`${prefix}-flame`} x1='0' y1='1' x2='0' y2='0'>
                                    <stop offset='0%' stopColor='#1d5cff' stopOpacity={0.9}/>
                                    <stop offset='60%' stopColor='#22c3ff' stopOpacity={0.7}/>
                                    <stop offset='100%' stopColor='#a5f3fc' stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            {flames.map((item) => (
                                <motion.path
                                    key={item.x}
                                    d={flame(item.x, item.h)}
                                    fill={`url(#${prefix}-flame)`}
                                    style={{originX: 0.5, originY: 1}}
                                    animate={{scaleY: [1, 1.18, 0.92, 1.1, 1], scaleX: [1, 0.92, 1.05, 0.95, 1]}}
                                    transition={{duration: 1.1, delay: item.delay, repeat: Infinity, ease: 'easeInOut'}}
                                />
                            ))}
                        </motion.g>
                    )
                    : null
                }
            </AnimatePresence>
        );
    }

    return (
        <AnimatePresence>
            {weather === 'rain'
                ? (
                    <motion.g
                        key='rain'
                        initial={{opacity: 0, y: -16}}
                        animate={{opacity: 1, y: 0}}
                        exit={{opacity: 0, y: -24, scale: 1.2}}
                        transition={{duration: 0.5}}
                    >
                        <motion.g animate={{x: [-3, 3, -3]}} transition={{duration: 4, repeat: Infinity, ease: 'easeInOut'}}>
                            <ellipse cx={100} cy={4} rx={44} ry={13} fill='#475569'/>
                            <circle cx={78} cy={-2} r={15} fill='#64748b'/>
                            <circle cx={104} cy={-8} r={19} fill='#64748b'/>
                            <circle cx={126} cy={0} r={13} fill='#64748b'/>
                        </motion.g>
                        {drops.map((x, index) => (
                            <motion.line
                                key={x}
                                x1={x}
                                x2={x - 2}
                                y1={16}
                                y2={24}
                                stroke='#7dd3fc'
                                strokeWidth={2}
                                strokeLinecap='round'
                                animate={{y: [0, 22], opacity: [0, 1, 0]}}
                                transition={{duration: 0.8, delay: index * 0.15, repeat: Infinity, ease: 'easeIn'}}
                            />
                        ))}
                    </motion.g>
                )
                : null
            }

            {weather === 'sun'
                ? (
                    <motion.g
                        key='sun'
                        initial={{opacity: 0, scale: 0, x: 0}}
                        animate={{opacity: 1, scale: 1}}
                        exit={{opacity: 0, scale: 0}}
                        style={{originX: '168px', originY: '22px'}}
                        transition={{type: 'spring', stiffness: 160, damping: 14}}
                    >
                        <motion.g
                            style={{originX: '168px', originY: '22px'}}
                            animate={{rotate: 360}}
                            transition={{duration: 12, repeat: Infinity, ease: 'linear'}}
                        >
                            {Array.from({length: 8}, (_, index) => (
                                <rect
                                    key={index}
                                    x={166.5}
                                    y={-4}
                                    width={3}
                                    height={8}
                                    rx={1.5}
                                    fill='#fcd34d'
                                    transform={`rotate(${index * 45} 168 22)`}
                                />
                            ))}
                        </motion.g>
                        <circle cx={168} cy={22} r={12} fill='#fbbf24' filter={`url(#${prefix}-glow)`}/>
                    </motion.g>
                )
                : null
            }
        </AnimatePresence>
    );
}

export default MascotWeatherComponent;
