import {MouseEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'framer-motion';
import {computeStats} from 'journal/core/helpers/trade-stats';
import {formatDateTime, formatMoney} from 'journal/core/helpers/format';
import ButtonComponent from 'journal/core/shared/button/button.component';
import CountUpComponent from 'journal/core/shared/count-up/count-up.component';
import MascotComponent from 'journal/core/shared/mascot/mascot.component';
import MascotBubbleComponent from 'journal/core/shared/mascot/mascot-bubble.component';
import {IMascotMood} from 'journal/core/shared/mascot/mascot';
import {outcomeLabelKey} from 'journal/pages/trades/trades.constants';
import useLocalization from 'journal/assets/lang';
import {IDaySummary} from '../../dashboard.d';
import './day-summary.style.scss';

const CARD_STEP = 0.45;

// "Günün xülasəsi": xarakter günün trade-lərini bir-bir göstərir, sonda yekun sayılır.
function DaySummaryComponent({open, trades, gender, onClose}: IDaySummary) {

    const translate = useLocalization();
    const [revealed, setRevealed] = useState<boolean>(false);

    const ordered = useMemo(
        () => [...trades].sort((a, b) => (a.openedAt ?? '').localeCompare(b.openedAt ?? '')),
        [trades],
    );
    const total = useMemo(() => computeStats(trades).netPnl, [trades]);

    useEffect(() => {
        if (!open) {
            setRevealed(false);
            return;
        }
        const timeout = window.setTimeout(() => setRevealed(true), (ordered.length * CARD_STEP + 0.5) * 1000);
        return () => window.clearTimeout(timeout);
    }, [open, ordered.length]);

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

    const handleCardClick = useCallback(
        (event: MouseEvent<HTMLDivElement>) => {
            event.stopPropagation();
        },
        [],
    );

    const tone = total > 0 ? 'profit' : total < 0 ? 'loss' : 'flat';
    const mood: IMascotMood = !revealed ? 'focus' : total > 0 ? 'happy' : total < 0 ? 'sad' : 'neutral';
    const message = !revealed
        ? translate('day_summary_intro', {count: ordered.length})
        : translate(`day_summary_${tone}`);

    // Portal: valideyndə transform/filter olsa da overlay bütün ekranı tutsun.
    return createPortal(
        <AnimatePresence>
            {open
                ? (
                    <motion.div
                        key='day-summary'
                        className='day-summary'
                        initial={{opacity: 0}}
                        animate={{opacity: 1}}
                        exit={{opacity: 0}}
                        onClick={onClose}
                    >
                        <motion.div
                            className='day-summary__card'
                            role='dialog'
                            aria-modal='true'
                            aria-label={translate('day_summary_title')}
                            initial={{y: 40, opacity: 0, scale: 0.95}}
                            animate={{y: 0, opacity: 1, scale: 1}}
                            exit={{y: 20, opacity: 0}}
                            transition={{type: 'spring', stiffness: 200, damping: 22}}
                            onClick={handleCardClick}
                        >
                            <div className='day-summary__presenter'>
                                <div className='day-summary__bubble'>
                                    <MascotBubbleComponent text={message}/>
                                </div>
                                <MascotComponent gender={gender} mood={mood} size={170} label={translate('mascot_label')}/>
                            </div>

                            <div className='day-summary__content'>
                                <span className='section-label'>{translate('day_summary_title')}</span>
                                <ul className='day-summary__list'>
                                    {ordered.map((trade, index) => {
                                        const pnlTone = trade.outcome === 'pending' ? 'flat' : (trade.pnl ?? 0) > 0 ? 'profit' : (trade.pnl ?? 0) < 0 ? 'loss' : 'flat';
                                        return (
                                            <motion.li
                                                key={trade.id}
                                                className={`day-summary__trade day-summary__trade--${pnlTone}`}
                                                initial={{opacity: 0, x: 60, rotate: 4}}
                                                animate={{opacity: 1, x: 0, rotate: 0}}
                                                transition={{delay: 0.3 + index * CARD_STEP, type: 'spring', stiffness: 220, damping: 20}}
                                            >
                                                <div>
                                                    <b>{trade.instrument ?? '—'}</b>
                                                    <span>{formatDateTime(trade.openedAt).split(' ')[1]}{trade.setupType ? ` · ${trade.setupType}` : ''}</span>
                                                </div>
                                                <div className='day-summary__result'>
                                                    <span className={`day-summary__pnl day-summary__pnl--${pnlTone}`}>
                                                        {trade.outcome === 'pending' ? '—' : formatMoney(trade.pnl)}
                                                    </span>
                                                    <span>{translate(outcomeLabelKey[trade.outcome])}</span>
                                                </div>
                                            </motion.li>
                                        );
                                    })}
                                </ul>

                                <AnimatePresence>
                                    {revealed
                                        ? (
                                            <motion.div
                                                className='day-summary__total'
                                                initial={{opacity: 0, y: 16, scale: 0.9}}
                                                animate={{opacity: 1, y: 0, scale: 1}}
                                                transition={{type: 'spring', stiffness: 260, damping: 18}}
                                            >
                                                <span>{translate('day_summary_total')}</span>
                                                <CountUpComponent
                                                    value={total}
                                                    format={formatMoney}
                                                    className={`day-summary__pnl day-summary__pnl--${tone} day-summary__total-value`}
                                                />
                                            </motion.div>
                                        )
                                        : null
                                    }
                                </AnimatePresence>

                                <ButtonComponent type='primary' gradient onClick={onClose} className='day-summary__close'>
                                    {translate('close')}
                                </ButtonComponent>
                            </div>
                        </motion.div>
                    </motion.div>
                )
                : null
            }
        </AnimatePresence>,
        document.body,
    );
}

export default DaySummaryComponent;
