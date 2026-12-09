import {useCallback, useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {motion, useReducedMotion} from 'framer-motion';
import {formatMoney} from 'journal/core/helpers/format';
import useLocalization from 'journal/assets/lang';
import {outcomeLabelKey} from '../../trades.constants';
import {IFlyingCard} from './flying-card.d';
import './flying-card.style.scss';

const CARD_W = 240;
const CARD_H = 64;
const FIND_ROW_MS = 380;

// Yadda saxlanan trade kart kimi ekranın ortasında görünür və cədvəldəki öz sətrinə "düşür".
function FlyingCardComponent({trade, onLanded}: IFlyingCard) {

    const translate = useLocalization();
    const reduceMotion = useReducedMotion();
    const [target, setTarget] = useState<{x: number; y: number} | null>(null);

    const startX = window.innerWidth / 2 - CARD_W / 2;
    const startY = window.innerHeight / 2 - CARD_H / 2;

    useEffect(() => {
        if (reduceMotion) {
            onLanded();
            return;
        }
        // Siyahı yenilənib sətir render olunana qədər qısa gözləmə.
        const timeout = window.setTimeout(() => {
            const row = document.querySelector(`tr[data-row-key="${CSS.escape(trade.id)}"]`)
                ?? document.querySelector('.trades__table');
            row?.scrollIntoView({block: 'nearest'});
            const rect = row?.getBoundingClientRect();
            setTarget(rect
                ? {x: rect.left + 16, y: rect.top + rect.height / 2 - CARD_H / 2}
                : {x: startX, y: 120});
        }, FIND_ROW_MS);
        return () => window.clearTimeout(timeout);
    }, [trade.id, reduceMotion, onLanded, startX]);

    // İlk (görünmə) animasiyası bitəndə yox, yalnız sətrə "düşəndə" bitmiş sayılır.
    const handleComplete = useCallback(
        () => {
            if (target) {
                onLanded();
            }
        },
        [target, onLanded],
    );

    if (reduceMotion) {
        return null;
    }

    const tone = trade.outcome === 'pending' ? 'flat' : (trade.pnl ?? 0) > 0 ? 'profit' : (trade.pnl ?? 0) < 0 ? 'loss' : 'flat';

    return createPortal(
        <motion.div
            className={`flying-card flying-card--${tone}`}
            style={{width: CARD_W, height: CARD_H}}
            initial={{x: startX, y: startY + 30, scale: 0.7, opacity: 0}}
            animate={target
                ? {x: target.x, y: target.y, scale: 0.55, opacity: 0, rotate: -4}
                : {x: startX, y: startY, scale: 1, opacity: 1, rotate: 0}}
            transition={target
                ? {duration: 0.6, ease: [0.55, 0, 0.75, 0.2], opacity: {duration: 0.6, ease: 'easeIn'}}
                : {type: 'spring', stiffness: 260, damping: 20}}
            onAnimationComplete={handleComplete}
            aria-hidden='true'
        >
            <span className='flying-card__instrument'>{trade.instrument ?? '—'}</span>
            <span className='flying-card__outcome'>{translate(outcomeLabelKey[trade.outcome])}</span>
            <span className='flying-card__pnl'>{trade.outcome === 'pending' ? '—' : formatMoney(trade.pnl)}</span>
        </motion.div>,
        document.body,
    );
}

export default FlyingCardComponent;
