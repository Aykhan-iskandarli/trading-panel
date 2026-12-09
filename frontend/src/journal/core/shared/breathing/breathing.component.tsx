import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'framer-motion';
import ButtonComponent from 'journal/core/shared/button/button.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import useLocalization from 'journal/assets/lang';
import {IBreathing} from './breathing.d';
import './breathing.style.scss';

const INHALE_S = 4;
const EXHALE_S = 6;
const TOTAL_S = INHALE_S + EXHALE_S;
const DONE_MS = 1800;

// 10 saniyəlik nəfəs məşqi: 4 saniyə nəfəs al, 6 saniyə ver. Dairə və xarakter birlikdə nəfəs alır.
function BreathingComponent({open, gender, onClose}: IBreathing) {

    const translate = useLocalization();
    const [elapsed, setElapsed] = useState<number>(0);

    useEffect(() => {
        if (!open) {
            setElapsed(0);
            return;
        }
        const started = Date.now();
        const interval = window.setInterval(() => {
            setElapsed(Math.min(TOTAL_S, (Date.now() - started) / 1000));
        }, 200);
        return () => window.clearInterval(interval);
    }, [open]);

    const done = elapsed >= TOTAL_S;

    useEffect(() => {
        if (!done) {
            return;
        }
        const timeout = window.setTimeout(onClose, DONE_MS);
        return () => window.clearTimeout(timeout);
    }, [done, onClose]);

    useEffect(() => {
        if (!open) {
            return;
        }
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [open, onClose]);

    const text = done
        ? translate('breathing_done')
        : elapsed < INHALE_S ? translate('breathing_in') : translate('breathing_out');

    // Portal: valideyndə transform/filter olsa da overlay bütün ekranı tutsun.
    return createPortal(
        <AnimatePresence>
            {open
                ? (
                    <motion.div
                        key='breathing'
                        className='breathing'
                        role='dialog'
                        aria-modal='true'
                        aria-label={translate('breathing_title')}
                        initial={{opacity: 0}}
                        animate={{opacity: 1}}
                        exit={{opacity: 0}}
                    >
                        <div className='breathing__stage'>
                            <motion.span
                                className='breathing__circle'
                                initial={{scale: 0.8}}
                                animate={{scale: [0.8, 1.35, 0.8]}}
                                transition={{duration: TOTAL_S, times: [0, INHALE_S / TOTAL_S, 1], ease: 'easeInOut'}}
                            />
                            <MascotComponent gender={gender} mood={done ? 'happy' : 'calm'} size={170} trackPointer={false}/>
                        </div>
                        <AnimatePresence mode='wait'>
                            <motion.p
                                key={text}
                                className='breathing__text'
                                aria-live='polite'
                                initial={{opacity: 0, y: 8}}
                                animate={{opacity: 1, y: 0}}
                                exit={{opacity: 0, y: -8}}
                            >
                                {text}
                            </motion.p>
                        </AnimatePresence>
                        {!done
                            ? <span className='breathing__count'>{Math.ceil(TOTAL_S - elapsed)}</span>
                            : null
                        }
                        <ButtonComponent type='text' onClick={onClose} className='breathing__skip'>
                            {translate('breathing_skip')}
                        </ButtonComponent>
                    </motion.div>
                )
                : null
            }
        </AnimatePresence>,
        document.body,
    );
}

export default BreathingComponent;
