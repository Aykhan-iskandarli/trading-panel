import {useEffect, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import classNames from 'classnames';
import {IMascotBubble} from './mascot';

// Danışıq balonu: mətn hərf-hərf yazılır (azaldılmış hərəkətdə birdən görünür).
function MascotBubbleComponent({text, placement = 'top'}: IMascotBubble) {

    const reduceMotion = useReducedMotion();
    const [visibleCount, setVisibleCount] = useState<number>(0);

    useEffect(() => {
        if (!text) {
            return;
        }
        if (reduceMotion) {
            setVisibleCount(text.length);
            return;
        }
        setVisibleCount(0);
        const interval = window.setInterval(() => {
            setVisibleCount((count) => {
                if (count >= text.length) {
                    window.clearInterval(interval);
                    return count;
                }
                return count + 1;
            });
        }, 22);
        return () => window.clearInterval(interval);
    }, [text, reduceMotion]);

    const bubbleClasses = classNames({
        'mascot-bubble': true,
        [`mascot-bubble--${placement}`]: true,
    });

    return (
        <div className='mascot-bubble__anchor' aria-live='polite'>
            <AnimatePresence mode='wait'>
                {text
                    ? (
                        <motion.div
                            key={text}
                            className={bubbleClasses}
                            initial={{opacity: 0, scale: 0.6, y: 10}}
                            animate={{opacity: 1, scale: 1, y: 0}}
                            exit={{opacity: 0, scale: 0.8, y: -6}}
                            transition={{type: 'spring', stiffness: 420, damping: 26}}
                        >
                            {/* Tam mətn ekran oxuyucu üçün; hərf-hərf görünən hissə yalnız vizualdır. */}
                            <span className='mascot-bubble__sr'>{text}</span>
                            <span aria-hidden='true'>
                                {text.slice(0, visibleCount)}
                                <span className='mascot-bubble__ghost'>{text.slice(visibleCount)}</span>
                            </span>
                        </motion.div>
                    )
                    : null
                }
            </AnimatePresence>
        </div>
    );
}

export default MascotBubbleComponent;
