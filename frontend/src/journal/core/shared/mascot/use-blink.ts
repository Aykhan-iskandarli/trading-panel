import {useEffect, useState} from 'react';

// Təsadüfi aralıqla göz qırpma; bəzən ikiqat — insan kimi görünsün deyə.
const useBlink = (enabled: boolean): boolean => {
    const [blinking, setBlinking] = useState<boolean>(false);

    useEffect(() => {
        if (!enabled) {
            return;
        }

        let timeout: number;

        const blink = (times: number) => {
            setBlinking(true);
            timeout = window.setTimeout(() => {
                setBlinking(false);
                if (times > 1) {
                    timeout = window.setTimeout(() => blink(times - 1), 160);
                    return;
                }
                schedule();
            }, 130);
        };

        const schedule = () => {
            timeout = window.setTimeout(() => blink(Math.random() < 0.2 ? 2 : 1), 2200 + Math.random() * 3800);
        };

        schedule();
        return () => window.clearTimeout(timeout);
    }, [enabled]);

    return blinking;
};

export default useBlink;
