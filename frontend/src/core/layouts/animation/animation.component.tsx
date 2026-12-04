import {AnimatePresence, motion} from 'framer-motion';
import {Outlet, useLocation} from 'react-router-dom';

// Page transition: short fade + lift. MotionConfig in App turns it off under reduced motion.
function AnimationComponent() {

    const location = useLocation();

    return (
        <AnimatePresence mode='wait'>
            <motion.div
                key={location.pathname}
                style={{height: '100%'}}
                initial={{opacity: 0, y: 12}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -8}}
                transition={{duration: 0.25, ease: [0.22, 1, 0.36, 1]}}
            >
                <Outlet/>
            </motion.div>
        </AnimatePresence>
    );
}

export default AnimationComponent;
