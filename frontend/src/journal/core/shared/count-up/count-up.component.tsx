import {useEffect, useRef} from 'react';
import {animate, useInView, useReducedMotion} from 'framer-motion';
import {ICountUp} from './count-up';

// Rəqəm ekrana girəndə 0-dan (və ya köhnə dəyərdən) yeni dəyərə sayılır.
// DOM-a birbaşa yazır ki, hər kadrda React render olmasın.
function CountUpComponent({value, format, duration = 1.2, className}: ICountUp) {

    const ref = useRef<HTMLSpanElement>(null);
    const previous = useRef<number>(0);
    const inView = useInView(ref, {once: true});
    const reduceMotion = useReducedMotion();

    useEffect(() => {
        const element = ref.current;
        if (!element || !inView) {
            return;
        }
        if (reduceMotion) {
            element.textContent = format(value);
            previous.current = value;
            return;
        }
        const controls = animate(previous.current, value, {
            duration,
            ease: [0.16, 1, 0.3, 1],
            onUpdate: (latest) => {
                element.textContent = format(latest);
            },
        });
        previous.current = value;
        return () => controls.stop();
    }, [value, format, duration, inView, reduceMotion]);

    return <span ref={ref} className={className}>{format(0)}</span>;
}

export default CountUpComponent;
