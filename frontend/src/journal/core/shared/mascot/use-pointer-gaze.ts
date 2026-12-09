import {RefObject, useEffect} from 'react';
import {useMotionValue, useSpring} from 'framer-motion';
import {IGaze} from './mascot';

const springConfig = {stiffness: 140, damping: 16, mass: 0.6};

// Mouse-un xarakterin gözlərinə nisbətən harada olduğunu -1..1 aralığında verir.
// Mouse bir müddət tərpənməsə xarakter özü ətrafa göz gəzdirir ki, "donmuş" görünməsin.
const usePointerGaze = (ref: RefObject<HTMLElement>, enabled: boolean): IGaze => {
    const targetX = useMotionValue(0);
    const targetY = useMotionValue(0);
    const x = useSpring(targetX, springConfig);
    const y = useSpring(targetY, springConfig);

    useEffect(() => {
        if (!enabled) {
            targetX.set(0);
            targetY.set(0.15);
            return;
        }

        let lastMove = Date.now();

        const handleMove = (event: PointerEvent) => {
            const element = ref.current;
            if (!element) {
                return;
            }
            const rect = element.getBoundingClientRect();
            const dx = event.clientX - (rect.left + rect.width / 2);
            const dy = event.clientY - (rect.top + rect.height * 0.45);
            // dx / (|dx| + k) — yaxında həssas, uzaqda hamar doyur.
            targetX.set(dx / (Math.abs(dx) + 160));
            targetY.set(dy / (Math.abs(dy) + 160));
            lastMove = Date.now();
        };

        const wander = window.setInterval(() => {
            if (Date.now() - lastMove < 5000) {
                return;
            }
            targetX.set(Math.random() * 1.4 - 0.7);
            targetY.set(Math.random() * 0.8 - 0.3);
        }, 2600);

        window.addEventListener('pointermove', handleMove);
        return () => {
            window.removeEventListener('pointermove', handleMove);
            window.clearInterval(wander);
        };
    }, [enabled, ref, targetX, targetY]);

    return {x, y};
};

export default usePointerGaze;
