import {CSSProperties, useCallback, useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'framer-motion';
import {Button} from 'antd';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import colors from 'assets/styles/abstracts/color';
import {useOnboardingTourStyles} from './onboarding-tour.style';
import {IOnboardingTour, ITourRect, ITourStep} from './onboarding-tour';

// Order of the tour; a step whose element is not on the screen (no partner, paper panel hidden) is left out.
const STEPS: ITourStep[] = [
    {key: 'welcome', target: null, color: colors.accent},
    {key: 'symbol', target: 'symbol', color: colors.cyan},
    {key: 'timeframe', target: 'timeframe', color: colors.cyan},
    {key: 'partner', target: 'partner', color: colors.accent},
    {key: 'zen', target: 'zen', color: colors.warning},
    {key: 'ind_settings', target: 'ind-settings', color: colors.warning},
    {key: 'drawing', target: 'drawing', color: colors.bull},
    {key: 'chart_settings', target: 'chart-settings', color: colors.bull},
    {key: 'snapshot', target: 'snapshot', color: colors.cyan},
    {key: 'replay', target: 'replay', color: colors.accent},
    {key: 'paper', target: 'paper', color: colors.bear},
    {key: 'done', target: 'tour', color: colors.accent},
];

const PAD = 6;            // light around the element
const GAP = 18;           // element -> card
const CARD_W = 340;
const CARD_H = 230;       // estimate, for choosing above / below

const glowOf = (hex: string, alpha: number): string => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

const rectOf = (target: string | null): ITourRect | null => {
    if (!target) {
        return null;
    }
    const el = document.querySelector(`[data-tour="${target}"]`);
    if (!el) {
        return null;
    }
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) {
        return null;
    }
    return {x: r.x - PAD, y: r.y - PAD, w: r.width + 2 * PAD, h: r.height + 2 * PAD};
};

// Card next to the element: below, above, or (a tall element like the left tool bar) to its right.
const cardPosition = (rect: ITourRect | null): {left: number; top: number} => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(CARD_W, vw - 24);
    if (!rect) {
        return {left: (vw - w) / 2, top: Math.max(12, (vh - CARD_H) / 2)};
    }
    const clampX = (x: number) => Math.min(Math.max(12, x), vw - w - 12);
    const clampY = (y: number) => Math.min(Math.max(12, y), vh - CARD_H - 12);
    if (rect.h > vh * 0.45 && rect.x + rect.w + GAP + w < vw) {
        return {left: rect.x + rect.w + GAP, top: clampY(rect.y + 40)};
    }
    const left = clampX(rect.x + rect.w / 2 - w / 2);
    if (rect.y + rect.h + GAP + CARD_H < vh) {
        return {left, top: rect.y + rect.h + GAP};
    }
    return {left, top: Math.max(12, rect.y - GAP - CARD_H)};
};

const sameRect = (a: ITourRect | null, b: ITourRect | null): boolean => {
    if (!a || !b) {
        return a === b;
    }
    return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5;
};

const OnboardingTourComponent = ({open, onClose}: IOnboardingTour) => {
    const classes = useOnboardingTourStyles();
    const translate = useLocalization();
    const [index, setIndex] = useState(0);
    const [rect, setRect] = useState<ITourRect | null>(null);

    // Only the steps whose element is there when the tour starts.
    const steps = useMemo(
        () => (open ? STEPS.filter((s) => !s.target || s.key === 'done' || document.querySelector(`[data-tour="${s.target}"]`)) : []),
        [open],
    );
    const step = steps[Math.min(index, steps.length - 1)] ?? null;
    const last = index >= steps.length - 1;

    useEffect(() => {
        if (open) {
            setIndex(0);
        }
    }, [open]);

    // Follow the element (layout animations, resize, the paper panel opening).
    useEffect(() => {
        if (!open || !step) {
            return;
        }
        document.querySelector(`[data-tour="${step.target}"]`)?.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
        let raf = 0;
        const tick = () => {
            const next = rectOf(step.target);
            setRect((prev) => (sameRect(prev, next) ? prev : next));
            raf = requestAnimationFrame(tick);
        };
        tick();
        return () => cancelAnimationFrame(raf);
    }, [open, step]);

    const handleNext = useCallback(() => {
        if (last) {
            onClose();
        } else {
            setIndex((i) => i + 1);
        }
    }, [last, onClose]);
    const handleBack = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

    useEffect(() => {
        if (!open) {
            return;
        }
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
            } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
                e.preventDefault();
                handleNext();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                handleBack();
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [open, onClose, handleNext, handleBack]);

    if (!open || !step) {
        return null;
    }

    const vars = {'--tour-color': step.color, '--tour-glow': glowOf(step.color, 0.22)} as CSSProperties;
    const pos = cardPosition(rect);
    const nextLabel = index === 0 ? 'tour_start' : last ? 'tour_finish' : 'tour_next';

    return createPortal(
        <div className={classes.root} style={vars} role='dialog' aria-modal='true'
             aria-label={translate(`tour_${step.key}_title`)}>
            {rect ? (
                <motion.div
                    className={classes.spot}
                    initial={false}
                    animate={{left: rect.x, top: rect.y, width: rect.w, height: rect.h}}
                    transition={{type: 'spring', stiffness: 260, damping: 30}}
                >
                    <span className={classes.ring}/>
                    <span className={classNames(classes.ring, classes.ringLate)}/>
                    <span className={classes.spotBorder}/>
                    <span className={classes.beacon}/>
                </motion.div>
            ) : <div className={classes.mask}/>}
            <AnimatePresence mode='wait'>
                <motion.div
                    key={step.key}
                    className={classes.card}
                    style={{left: pos.left, top: pos.top}}
                    initial={{opacity: 0, y: 10, scale: 0.97}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: -6, scale: 0.98}}
                    transition={{duration: 0.25, ease: [0.22, 1, 0.36, 1]}}
                >
                    <div className={classes.head}>
                        <span className={classes.count}>{index + 1} / {steps.length}</span>
                        <h3 className={classes.title}>{translate(`tour_${step.key}_title`)}</h3>
                    </div>
                    <p className={classes.text}>{translate(`tour_${step.key}_text`)}</p>
                    <div className={classes.progress} aria-hidden='true'>
                        {steps.map((s, i) => (
                            <span key={s.key} className={classNames(classes.dot, {[classes.dotOn]: i <= index})}/>
                        ))}
                    </div>
                    <div className={classes.actions}>
                        {last ? <span className={classes.skip}/> : (
                            <button type='button' className={classes.skip} onClick={onClose}>{translate('tour_skip')}</button>
                        )}
                        {index > 0 ? <Button size='small' onClick={handleBack}>{translate('tour_back')}</Button> : null}
                        <Button size='small' type='primary' onClick={handleNext} autoFocus>{translate(nextLabel)}</Button>
                    </div>
                    {index === 0 ? <div className={classes.keys}>{translate('tour_keys')}</div> : null}
                </motion.div>
            </AnimatePresence>
        </div>,
        document.body,
    );
};

export default OnboardingTourComponent;
