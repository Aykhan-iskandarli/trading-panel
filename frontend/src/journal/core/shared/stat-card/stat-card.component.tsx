import {MouseEvent, useCallback} from 'react';
import {Skeleton} from 'antd';
import {motion, useMotionValue, useSpring, useTransform} from 'framer-motion';
import classNames from 'classnames';
import {IStatCard} from './stat-card.d';
import './stat-card.style.scss';

const tiltSpring = {stiffness: 220, damping: 18};

function StatCardComponent({icon, label, value, meta, accent = 'primary', loading, extra, delay = 0}: IStatCard) {

    // Kart mouse-a doğru yüngülcə əyilir (3D tilt).
    const pointerX = useMotionValue(0);
    const pointerY = useMotionValue(0);
    const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [7, -7]), tiltSpring);
    const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-7, 7]), tiltSpring);

    const handleMouseMove = useCallback(
        (event: MouseEvent<HTMLDivElement>) => {
            const rect = event.currentTarget.getBoundingClientRect();
            pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
            pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
        },
        [pointerX, pointerY],
    );

    const handleMouseLeave = useCallback(
        () => {
            pointerX.set(0);
            pointerY.set(0);
        },
        [pointerX, pointerY],
    );

    const rootClasses = classNames({
        'stat-card': true,
        [`stat-card--${accent}`]: true,
    });

    return (
        <motion.div
            className={rootClasses}
            style={{rotateX, rotateY, transformPerspective: 800}}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            initial={{opacity: 0, y: 30, scale: 0.96}}
            animate={{opacity: 1, y: 0, scale: 1}}
            transition={{duration: 0.6, delay, ease: [0.16, 1, 0.3, 1]}}
        >
            <div className='stat-card__top'>
                <span className='stat-card__icon'>{icon}</span>
                {extra ?? null}
            </div>
            <span className='stat-card__label'>{label}</span>
            {loading
                ? <Skeleton active paragraph={false} title={{width: '70%'}}/>
                : <span className='stat-card__value'>{value}</span>
            }
            {meta ? <span className='stat-card__meta'>{meta}</span> : null}
        </motion.div>
    );
}

export default StatCardComponent;
