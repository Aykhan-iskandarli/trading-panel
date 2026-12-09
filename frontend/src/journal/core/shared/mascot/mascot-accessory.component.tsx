import {AnimatePresence, motion} from 'framer-motion';
import {IMascotAccessoryLayer} from './mascot-accessory';

const steam = [
    {x: 52, delay: 0},
    {x: 59, delay: 0.6},
];

// `head` qatı başla birlikdə hərəkət edir (qulaqcıq), `body` qatı bədəndə (qəhvə, kubok).
function MascotAccessoryComponent({accessory, layer, look, prefix}: IMascotAccessoryLayer) {

    if (layer === 'head') {
        return (
            <AnimatePresence>
                {accessory === 'headphones'
                    ? (
                        <motion.g
                            key='headphones'
                            initial={{opacity: 0, y: -20}}
                            animate={{opacity: 1, y: 0}}
                            exit={{opacity: 0, y: -20}}
                            transition={{type: 'spring', stiffness: 200, damping: 18}}
                        >
                            <path d='M40 106 C34 40 166 40 160 106' fill='none' stroke='#141c30' strokeWidth={8} strokeLinecap='round'/>
                            <path d='M40 106 C34 40 166 40 160 106' fill='none' stroke='#22c3ff' strokeWidth={1.4} strokeLinecap='round' opacity={0.7}/>
                            <rect x={31} y={94} width={17} height={30} rx={8} fill='#141c30' stroke='#22c3ff' strokeWidth={1.4}/>
                            <rect x={152} y={94} width={17} height={30} rx={8} fill='#141c30' stroke='#22c3ff' strokeWidth={1.4}/>
                            <circle cx={39.5} cy={109} r={2.5} fill='#22c3ff' filter={`url(#${prefix}-glow)`}/>
                            <circle cx={160.5} cy={109} r={2.5} fill='#22c3ff' filter={`url(#${prefix}-glow)`}/>
                        </motion.g>
                    )
                    : null
                }
            </AnimatePresence>
        );
    }

    return (
        <AnimatePresence>
            {accessory === 'coffee'
                ? (
                    <motion.g
                        key='coffee'
                        initial={{opacity: 0, y: 40}}
                        animate={{opacity: 1, y: 0}}
                        exit={{opacity: 0, y: 40}}
                        transition={{type: 'spring', stiffness: 180, damping: 18}}
                    >
                        <path d='M44 200 L70 200 L67 230 C66 234 48 234 47 230 Z' fill='#f8fafc'/>
                        <path d='M44 200 L70 200 L69 208 L45 208 Z' fill='#0d80f2'/>
                        <path d='M70 206 C80 206 80 220 68 220' fill='none' stroke='#f8fafc' strokeWidth={3}/>
                        <ellipse cx={57} cy={232} rx={16} ry={7} fill={look.skin}/>
                        {steam.map((item) => (
                            <motion.path
                                key={item.x}
                                d={`M ${item.x} 196 C ${item.x - 4} 190 ${item.x + 4} 186 ${item.x} 180`}
                                fill='none'
                                stroke='rgba(226, 232, 240, 0.7)'
                                strokeWidth={2}
                                strokeLinecap='round'
                                animate={{y: [0, -8], opacity: [0, 1, 0]}}
                                transition={{duration: 1.8, delay: item.delay, repeat: Infinity}}
                            />
                        ))}
                    </motion.g>
                )
                : null
            }

            {accessory === 'trophy'
                ? (
                    <motion.g
                        key='trophy'
                        initial={{opacity: 0, y: 70}}
                        animate={{opacity: 1, y: 0}}
                        exit={{opacity: 0, y: 70}}
                        transition={{type: 'spring', stiffness: 200, damping: 16}}
                    >
                        <motion.g
                            style={{originX: 0.3, originY: 1}}
                            animate={{rotate: [0, -4, 4, 0]}}
                            transition={{duration: 1.6, repeat: Infinity, ease: 'easeInOut'}}
                        >
                            <path d='M146 240 C148 214 158 190 170 170 L188 176 C180 196 174 218 172 240 Z' fill={`url(#${prefix}-hoodie)`} stroke='rgba(13, 128, 242, 0.35)' strokeWidth={1}/>
                            <ellipse cx={179} cy={168} rx={12} ry={8} fill={look.skin}/>
                            <rect x={175} y={150} width={8} height={12} fill='#d97706'/>
                            <rect x={169} y={160} width={20} height={5} rx={2} fill='#b45309'/>
                            <path d='M164 116 L194 116 C194 136 186 146 179 146 C172 146 164 136 164 116 Z' fill='#fbbf24' filter={`url(#${prefix}-glow)`}/>
                            <path d='M164 120 C154 120 156 134 166 134 M194 120 C204 120 202 134 192 134' fill='none' stroke='#fbbf24' strokeWidth={3}/>
                            <path d='M172 122 L172 136' stroke='rgba(255, 255, 255, 0.6)' strokeWidth={2.5} strokeLinecap='round'/>
                        </motion.g>
                    </motion.g>
                )
                : null
            }
        </AnimatePresence>
    );
}

export default MascotAccessoryComponent;
