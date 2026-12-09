import {motion} from 'framer-motion';
import {Outlet, useLocation} from 'react-router-dom';

// Page transition: the new page fades in and lifts. No exit step: waiting for the old page (the heavy chart)
// to leave could stall and leave the screen empty. MotionConfig in App turns it off under reduced motion.
function AnimationComponent() {

    const location = useLocation();
    // Only the app's top-level page counts: inside a sub-app (/journal/...) its own pages animate, its menu stays.
    const page = '/' + (location.pathname.split('/')[1] ?? '');

    return (
        <motion.div
            key={page}
            style={{height: '100%'}}
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.25, ease: [0.22, 1, 0.36, 1]}}
        >
            <Outlet/>
        </motion.div>
    );
}

export default AnimationComponent;
