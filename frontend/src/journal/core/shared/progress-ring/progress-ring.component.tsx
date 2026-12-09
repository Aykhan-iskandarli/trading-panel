import {useId} from 'react';
import {motion} from 'framer-motion';
import {IProgressRing} from './progress-ring';
import './progress-ring.style.scss';

function ProgressRingComponent({value, size = 64, stroke = 7, children}: IProgressRing) {

    const gradientId = `ring-${useId().replace(/:/g, '')}`;
    const radius = (size - stroke) / 2;
    const progress = Math.max(0, Math.min(100, value)) / 100;

    return (
        <span className='progress-ring' style={{width: size, height: size}}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden='true'>
                <defs>
                    <linearGradient id={gradientId} x1='0' y1='0' x2='1' y2='1'>
                        <stop offset='0%' stopColor='#1d5cff'/>
                        <stop offset='100%' stopColor='#22c3ff'/>
                    </linearGradient>
                </defs>
                <circle cx={size / 2} cy={size / 2} r={radius} fill='none' stroke='rgba(255, 255, 255, 0.07)' strokeWidth={stroke}/>
                <motion.circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill='none'
                    stroke={`url(#${gradientId})`}
                    strokeWidth={stroke}
                    strokeLinecap='round'
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                    initial={{pathLength: 0}}
                    whileInView={{pathLength: progress}}
                    viewport={{once: true}}
                    transition={{duration: 1.4, ease: [0.16, 1, 0.3, 1]}}
                />
            </svg>
            {children ? <span className='progress-ring__content'>{children}</span> : null}
        </span>
    );
}

export default ProgressRingComponent;
