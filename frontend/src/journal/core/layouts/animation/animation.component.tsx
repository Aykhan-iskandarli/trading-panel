import {useState} from 'react';
import {useLocation, useOutlet} from 'react-router-dom';
import {AnimatePresence, motion, Variants} from 'framer-motion';

// Çıxan səhifə öz məzmununu saxlasın deyə outlet ilk render-də "dondurulur" —
// əks halda çıxış animasiyası zamanı köhnə qutuda yeni səhifə görünür.
const FrozenOutlet = () => {
    const outlet = useOutlet();
    const [frozen] = useState(outlet);
    return frozen;
};

const AnimationComponent = () => {
    const location = useLocation();

    const variants: Variants = {
        enter: {opacity: 0, y: 18, filter: 'blur(6px)'},
        // Bitəndə filter silinir: qalan `filter` içindəki `position: fixed` overlay-ləri səhifəyə "yapışdırır".
        center: {zIndex: 1, opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: {filter: 'none'}},
        exit: {zIndex: 0, opacity: 0, y: -12, filter: 'blur(4px)'},
    };

    return (
        <AnimatePresence mode='wait'>
            <motion.div
                variants={variants}
                initial='enter'
                animate='center'
                exit='exit'
                transition={{duration: 0.35, ease: [0.16, 1, 0.3, 1]}}
                key={location.pathname}
            >
                <FrozenOutlet/>
            </motion.div>
        </AnimatePresence>
    );
};

export default AnimationComponent;
