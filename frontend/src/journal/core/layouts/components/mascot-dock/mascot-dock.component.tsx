import {useCallback, useEffect, useState} from 'react';
import {motion} from 'framer-motion';
import {useStore} from 'journal/store/store.config';
import useMascotState from 'journal/core/helpers/use-mascot-state';
import useMascotWeather from 'journal/core/helpers/use-mascot-weather';
import useDayPhase, {accessoryForPhase} from 'journal/core/helpers/use-day-phase';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import MascotBubbleComponent from 'journal/core/shared/mascot/mascot-bubble.component';
import {useGetTrades} from 'journal/pages/trades/actions/trades.query';
import useLocalization from 'journal/assets/lang';
import './mascot-dock.style.scss';

const POKE_MS = 4000;
const pokeKeys = ['mascot_poke_1', 'mascot_poke_2', 'mascot_poke_3', 'mascot_poke_4', 'mascot_poke_5'];

// Səhifənin küncündəki kiçik xarakter. Trade reaksiyalarını göstərir,
// üstünə basanda məsləhət deyir.
function MascotDockComponent() {

    const translate = useLocalization();
    const profile = useStore('profile');
    const state = useMascotState({baseMood: 'idle', baseMessage: null});
    const {data: trades} = useGetTrades();
    const weather = useMascotWeather(trades);
    const {phase} = useDayPhase();

    const [poke, setPoke] = useState<string | null>(null);

    useEffect(() => {
        if (!poke) {
            return;
        }
        const timeout = window.setTimeout(() => setPoke(null), POKE_MS);
        return () => window.clearTimeout(timeout);
    }, [poke]);

    const handlePoke = useCallback(
        () => {
            const next = pokeKeys[Math.floor(Math.random() * pokeKeys.length)];
            setPoke(translate(next));
        },
        [translate],
    );

    if (!profile) {
        return null;
    }

    const mood = poke && state.mood !== 'sad' && state.mood !== 'worried' ? 'happy' : state.mood;
    const message = state.message ?? poke;

    return (
        <motion.div
            className='mascot-dock'
            initial={{opacity: 0, y: 60}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 60}}
            transition={{type: 'spring', stiffness: 180, damping: 20}}
        >
            <div className='mascot-dock__bubble'>
                <MascotBubbleComponent text={message} placement='left'/>
            </div>
            <button type='button' className='mascot-dock__button' onClick={handlePoke} aria-label={translate('mascot_label')}>
                <MascotComponent gender={profile.gender} mood={mood} weather={weather} accessory={accessoryForPhase[phase]} size={112} label={translate('mascot_label')}/>
            </button>
        </motion.div>
    );
}

export default MascotDockComponent;
