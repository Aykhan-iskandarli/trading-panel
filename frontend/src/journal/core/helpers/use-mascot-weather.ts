import {useEffect, useMemo, useRef, useState} from 'react';
import {IMascotWeather} from 'journal/core/shared/mascot/mascot';
import TradeModel from 'journal/pages/trades/models/trade.model';
import {currentStreak} from './trade-stats';

const SUN_MS = 6000;
const STREAK = 3;

// Seriyaya görə xarakterin "havası": 3+ qələbə → alov, 3+ stop → yağış buludu.
// Yağışdan sonra ilk qələbə gələndə bulud dağılır və bir neçə saniyə günəş çıxır.
const useMascotWeather = (trades: TradeModel[] | undefined): IMascotWeather | null => {

    const streak = useMemo(() => currentStreak(trades ?? []), [trades]);
    const base: IMascotWeather | null = streak.count >= STREAK
        ? (streak.type === 'win' ? 'fire' : 'rain')
        : null;

    const previous = useRef<IMascotWeather | null>(null);
    const [sunny, setSunny] = useState<boolean>(false);

    useEffect(() => {
        if (previous.current === 'rain' && base !== 'rain' && streak.type === 'win') {
            setSunny(true);
            const timeout = window.setTimeout(() => setSunny(false), SUN_MS);
            previous.current = base;
            return () => window.clearTimeout(timeout);
        }
        previous.current = base;
    }, [base, streak.type]);

    return sunny ? 'sun' : base;
};

export default useMascotWeather;
