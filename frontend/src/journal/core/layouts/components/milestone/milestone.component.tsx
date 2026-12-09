import {MouseEvent, useCallback, useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {useDispatch} from 'react-redux';
import {useStore} from 'journal/store/store.config';
import {setMilestones} from 'journal/store/store.reducer';
import {reachedMilestones} from 'journal/core/helpers/milestones';
import ButtonComponent from 'journal/core/shared/button/button.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import {useGetTrades} from 'journal/pages/trades/actions/trades.query';
import useLocalization from 'journal/assets/lang';
import './milestone.style.scss';

// Yeni mərhələyə çatanda xarakter kubokla çıxır. Hər mərhələ bir dəfə göstərilir.
function MilestoneComponent() {

    const translate = useLocalization();
    const dispatch = useDispatch();
    const profile = useStore('profile');
    const seen = useStore('milestones');
    const {data: trades, isSuccess} = useGetTrades();

    const [active, setActive] = useState<string | null>(null);

    useEffect(() => {
        if (!isSuccess || !trades) {
            return;
        }
        const reached = reachedMilestones(trades);
        const fresh = reached.filter((id) => !seen.includes(id));
        if (!fresh.length) {
            return;
        }
        // Eyni anda bir neçəsi qazanılıbsa (məs. import) yalnız ən böyüyü göstərilir.
        setActive(fresh[fresh.length - 1]);
        dispatch(setMilestones([...seen, ...fresh]));
    }, [trades, isSuccess, seen, dispatch]);

    const handleClose = useCallback(
        () => {
            setActive(null);
        },
        [],
    );

    // Kartın içinə basanda bağlanmasın — yalnız arxa fona basanda.
    const handleCardClick = useCallback(
        (event: MouseEvent<HTMLDivElement>) => {
            event.stopPropagation();
        },
        [],
    );

    useEffect(() => {
        if (!active) {
            return;
        }
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setActive(null);
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [active]);

    return (
        <AnimatePresence>
            {active && profile
                ? (
                    <motion.div
                        key='milestone'
                        className='milestone'
                        initial={{opacity: 0}}
                        animate={{opacity: 1}}
                        exit={{opacity: 0}}
                        onClick={handleClose}
                    >
                        <motion.div
                            className='milestone__card'
                            role='dialog'
                            aria-modal='true'
                            aria-labelledby='milestone-title'
                            initial={{scale: 0.7, y: 40, opacity: 0}}
                            animate={{scale: 1, y: 0, opacity: 1}}
                            exit={{scale: 0.9, y: 20, opacity: 0}}
                            transition={{type: 'spring', stiffness: 220, damping: 20}}
                            onClick={handleCardClick}
                        >
                            <span className='milestone__rays' aria-hidden='true'/>
                            <MascotComponent
                                gender={profile.gender}
                                mood='excited'
                                accessory='trophy'
                                weather='fire'
                                size={210}
                                label={translate('mascot_label')}
                            />
                            <span className='milestone__label section-label'>{translate('milestone_label')}</span>
                            <h2 id='milestone-title'>{translate(`milestone_${active}_title`)}</h2>
                            <p>{translate(`milestone_${active}_desc`, {name: profile.name})}</p>
                            <ButtonComponent type='primary' gradient size='large' onClick={handleClose} autoFocus>
                                {translate('milestone_continue')}
                            </ButtonComponent>
                        </motion.div>
                    </motion.div>
                )
                : null
            }
        </AnimatePresence>
    );
}

export default MilestoneComponent;
