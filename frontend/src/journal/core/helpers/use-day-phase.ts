import {useEffect, useState} from 'react';
import {IMascotAccessory} from 'journal/core/shared/mascot/mascot';

export type IDayPhase = 'morning' | 'day' | 'evening' | 'night';

// London 07:00 UTC-də açılır, NY 21:00 UTC-də bağlanır (sessions.ts ilə eyni saatlar).
const LONDON_OPEN_UTC = 7;
const MORNING_WINDOW_H = 2;
const NY_CLOSE_UTC = 21;

export const dayPhaseOf = (date: Date): IDayPhase => {
    const localHour = date.getHours();
    const utc = date.getUTCHours() + date.getUTCMinutes() / 60;
    const weekday = date.getUTCDay() !== 0 && date.getUTCDay() !== 6;

    if (weekday && utc >= LONDON_OPEN_UTC - MORNING_WINDOW_H && utc < LONDON_OPEN_UTC) {
        return 'morning';
    }
    if (localHour >= 23 || localHour < 6) {
        return 'night';
    }
    if (weekday && utc >= NY_CLOSE_UTC) {
        return 'evening';
    }
    return 'day';
};

export const minutesToLondonOpen = (date: Date): number => {
    const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes();
    return Math.max(0, LONDON_OPEN_UTC * 60 - utcMinutes);
};

// Səhər qəhvə, gecə qulaqcıq.
export const accessoryForPhase: Record<IDayPhase, IMascotAccessory | null> = {
    morning: 'coffee',
    day: null,
    evening: null,
    night: 'headphones',
};

const useDayPhase = () => {
    const [now, setNow] = useState<Date>(new Date());

    useEffect(() => {
        const interval = window.setInterval(() => setNow(new Date()), 60000);
        return () => window.clearInterval(interval);
    }, []);

    return {phase: dayPhaseOf(now), now};
};

export default useDayPhase;
