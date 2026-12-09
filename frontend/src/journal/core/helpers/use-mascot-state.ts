import {useEffect, useState} from 'react';
import {useStore} from 'journal/store/store.config';
import {IMascotMood} from 'journal/core/shared/mascot/mascot';
import useLocalization from 'journal/assets/lang';

const GREET_MS = 3600;
const REACTION_MS = 5200;
const SLEEP_AFTER_MS = 60000;

interface IUseMascotState {
    baseMood: IMascotMood;
    baseMessage: string | null;
    greetOnMount?: boolean;
    greetMessage?: string;
}

// Xarakterin hazırkı vəziyyətini bir yerdə idarə edir:
// salam → əsas əhval; trade reaksiyası gələndə bir neçə saniyəlik reaksiya;
// uzun müddət heç nə edilməsə yuxu, istifadəçi tərpənəndə oyanma.
const useMascotState = ({baseMood, baseMessage, greetOnMount = false, greetMessage}: IUseMascotState) => {

    const translate = useLocalization();
    const profile = useStore('profile');
    const reaction = useStore('mascotReaction');

    const [greeting, setGreeting] = useState<boolean>(greetOnMount);
    const [reacting, setReacting] = useState<boolean>(false);
    const [sleeping, setSleeping] = useState<boolean>(false);

    useEffect(() => {
        if (!greetOnMount) {
            return;
        }
        const timeout = window.setTimeout(() => setGreeting(false), GREET_MS);
        return () => window.clearTimeout(timeout);
    }, [greetOnMount]);

    useEffect(() => {
        // Köhnə reaksiya (başqa səhifədə olmuş) təkrar oynamasın.
        if (!reaction || Date.now() - reaction.key > 1500) {
            return;
        }
        setGreeting(false);
        setSleeping(false);
        setReacting(true);
        const timeout = window.setTimeout(() => setReacting(false), REACTION_MS);
        return () => window.clearTimeout(timeout);
    }, [reaction]);

    useEffect(() => {
        let timeout = window.setTimeout(() => setSleeping(true), SLEEP_AFTER_MS);
        const wake = () => {
            setSleeping(false);
            window.clearTimeout(timeout);
            timeout = window.setTimeout(() => setSleeping(true), SLEEP_AFTER_MS);
        };
        window.addEventListener('pointermove', wake);
        window.addEventListener('keydown', wake);
        return () => {
            window.clearTimeout(timeout);
            window.removeEventListener('pointermove', wake);
            window.removeEventListener('keydown', wake);
        };
    }, []);

    if (reacting && reaction) {
        return {mood: reaction.mood, message: translate(reaction.messageKey, reaction.params)};
    }
    if (sleeping) {
        return {mood: 'sleepy' as IMascotMood, message: translate('mascot_sleepy')};
    }
    if (greeting) {
        return {mood: 'greet' as IMascotMood, message: greetMessage ?? translate('mascot_greet', {name: profile?.name ?? ''})};
    }
    return {mood: baseMood, message: baseMessage};
};

export default useMascotState;
