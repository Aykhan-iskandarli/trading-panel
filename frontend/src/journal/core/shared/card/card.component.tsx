import {MouseEvent, useCallback} from 'react';
import {motion} from 'framer-motion';
import classNames from 'classnames';
import {ICard} from './card.d';
import './card.style.scss';

function CardComponent({title, icon, extra, children, className, noPadding, delay = 0}: ICard) {

    // Mouse-un kart üzərindəki mövqeyi CSS dəyişəninə yazılır — işıq ləkəsi onu izləyir.
    const handleMouseMove = useCallback(
        (event: MouseEvent<HTMLDivElement>) => {
            const rect = event.currentTarget.getBoundingClientRect();
            event.currentTarget.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
            event.currentTarget.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
        },
        [],
    );

    const rootClasses = classNames({
        'app-card': true,
        [`${className}`]: !!className,
    });

    const bodyClasses = classNames({
        'app-card__body': true,
        'app-card__body--no-padding': !!noPadding,
    });

    return (
        <motion.div
            className={rootClasses}
            onMouseMove={handleMouseMove}
            initial={{opacity: 0, y: 24}}
            whileInView={{opacity: 1, y: 0}}
            viewport={{once: true, margin: '-40px'}}
            transition={{duration: 0.55, delay, ease: [0.16, 1, 0.3, 1]}}
        >
            {title ? (
                <div className='app-card__header'>
                    <div className='app-card__title'>
                        {icon ? <span className='app-card__icon'>{icon}</span> : null}
                        {title}
                    </div>
                    {extra ?? null}
                </div>
            ) : null}
            <div className={bodyClasses}>
                {children}
            </div>
        </motion.div>
    );
}

export default CardComponent;
