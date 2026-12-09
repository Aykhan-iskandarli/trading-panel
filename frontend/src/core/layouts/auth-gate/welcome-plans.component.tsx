import {forwardRef, MouseEvent as ReactMouseEvent, useCallback} from 'react';
import {motion, useMotionTemplate, useMotionValue, useSpring, useTransform, Variants} from 'framer-motion';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import {useWelcomePlansStyles} from './welcome-plans.style';
import {IWelcomePlans} from './auth-gate';

const EASE = [0.22, 1, 0.36, 1] as const;
const BASIC = ['welcome_basic_1', 'welcome_basic_5', 'welcome_basic_2', 'welcome_basic_3', 'welcome_basic_4', 'welcome_basic_6'];

const rise: Variants = {
    hidden: {opacity: 0, y: 28},
    show: (d: number = 0) => ({opacity: 1, y: 0, transition: {duration: 0.8, ease: EASE, delay: d}}),
};
const item: Variants = {
    hidden: {opacity: 0, x: -12},
    show: (i: number) => ({opacity: 1, x: 0, transition: {duration: 0.45, ease: EASE, delay: 0.7 + i * 0.07}}),
};

const Tick = () => (
    <svg width='12' height='12' viewBox='0 0 16 16' aria-hidden='true'>
        <path d='M3.5 8.5 6.5 11.5 12.5 4.5' fill='none' stroke='currentColor' strokeWidth='2.2' strokeLinecap='round'
              strokeLinejoin='round'/>
    </svg>
);

const Lock = ({size = 20}: {size?: number}) => (
    <svg width={size} height={size} viewBox='0 0 24 24' aria-hidden='true'>
        <rect x='5' y='11' width='14' height='9' rx='2.5' fill='none' stroke='currentColor' strokeWidth='1.7'/>
        <path d='M8 11V8a4 4 0 0 1 8 0v3' fill='none' stroke='currentColor' strokeWidth='1.7' strokeLinecap='round'/>
    </svg>
);

// A card that leans toward the pointer (a few degrees), with a light under the pointer.
const useTilt = (reduce: boolean) => {
    const px = useMotionValue(0.5);
    const py = useMotionValue(0.5);
    const rotateX = useSpring(useTransform(py, [0, 1], reduce ? [0, 0] : [7, -7]), {stiffness: 160, damping: 18});
    const rotateY = useSpring(useTransform(px, [0, 1], reduce ? [0, 0] : [-7, 7]), {stiffness: 160, damping: 18});
    const lx = useTransform(px, (v) => `${v * 100}%`);
    const ly = useTransform(py, (v) => `${v * 100}%`);
    const light = useMotionTemplate`radial-gradient(380px circle at ${lx} ${ly}, rgba(110,139,255,0.18), transparent 65%)`;
    const onMove = useCallback((e: ReactMouseEvent<HTMLElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width);
        py.set((e.clientY - r.top) / r.height);
    }, [px, py]);
    const onLeave = useCallback(() => {
        px.set(0.5);
        py.set(0.5);
    }, [px, py]);
    return {rotateX, rotateY, light, onMove, onLeave};
};

// The two plans: Basic (free, a gift) and Pro (coming).
const WelcomePlansComponent = forwardRef<HTMLElement, IWelcomePlans>(({reduce, onFree}, ref) => {
    const classes = useWelcomePlansStyles();
    const translate = useLocalization();
    const basic = useTilt(reduce);
    const pro = useTilt(reduce);
    const initial = reduce ? false : 'hidden';

    return (
        <section className={classes.plans} ref={ref} aria-labelledby='plans-title'>
            <div className={classes.backdrop} aria-hidden='true'/>
            <motion.div className={classes.head} initial={initial} whileInView='show' viewport={{once: true, amount: 0.6}}
                        variants={rise}>
                <h2 id='plans-title' className={classes.title}>{translate('welcome_plans_title')}</h2>
                <p className={classes.text}>{translate('welcome_plans_text')}</p>
            </motion.div>

            <div className={classes.cards}>
                <motion.article className={classNames(classes.card, classes.main)}
                                style={{rotateX: basic.rotateX, rotateY: basic.rotateY}}
                                onMouseMove={basic.onMove} onMouseLeave={basic.onLeave}
                                initial={reduce ? false : {opacity: 0, y: 50}} whileInView={{opacity: 1, y: 0}}
                                viewport={{once: true, amount: 0.25}} transition={{duration: 0.9, ease: EASE}}>
                    <span className={classes.ring} aria-hidden='true'/>
                    <div className={classNames(classes.body, classes.mainBody)}>
                        <motion.span className={classes.shine} style={{background: basic.light}} aria-hidden='true'/>
                        <span className={classes.grid} aria-hidden='true'/>
                        <svg className={classes.spark} viewBox='0 0 240 120' preserveAspectRatio='none' aria-hidden='true'>
                            <defs>
                                <linearGradient id='zenPlanSpark' x1='0' x2='1'>
                                    <stop offset='0' stopColor='#2962FF' stopOpacity='0'/>
                                    <stop offset='1' stopColor='#22D3A6'/>
                                </linearGradient>
                                <linearGradient id='zenPlanArea' x1='0' x2='0' y1='0' y2='1'>
                                    <stop offset='0' stopColor='#22D3A6' stopOpacity='0.16'/>
                                    <stop offset='1' stopColor='#22D3A6' stopOpacity='0'/>
                                </linearGradient>
                            </defs>
                            <path d='M0 100 L30 92 L55 96 L80 78 L105 84 L130 60 L155 66 L180 40 L205 46 L240 14 L240 120 L0 120 Z'
                                  fill='url(#zenPlanArea)'/>
                            <motion.path d='M0 100 L30 92 L55 96 L80 78 L105 84 L130 60 L155 66 L180 40 L205 46 L240 14'
                                         fill='none' stroke='url(#zenPlanSpark)' strokeWidth={2} strokeLinecap='round'
                                         initial={{pathLength: reduce ? 1 : 0}} whileInView={{pathLength: 1}}
                                         viewport={{once: true}} transition={{duration: 1.6, ease: 'easeInOut', delay: 0.4}}/>
                        </svg>

                        <div className={classes.top}>
                            <h3 className={classes.name}>Basic</h3>
                            <span className={classes.gift}>
                                <span className={classes.flag} aria-hidden='true'><i/><i/><i/></span>
                                {translate('welcome_gift_short')}
                            </span>
                        </div>
                        <p className={classes.sub}>{translate('welcome_basic_text')}</p>

                        <div className={classes.price}>
                            <span className={classes.oldPrice}>
                                $5<small>{translate('welcome_per_month')}</small>
                                <svg className={classes.strike} viewBox='0 0 100 20' preserveAspectRatio='none' aria-hidden='true'>
                                    <motion.path d='M2 14 L98 6' stroke='#F23645' strokeWidth='3' strokeLinecap='round' fill='none'
                                                 initial={{pathLength: reduce ? 1 : 0}} whileInView={{pathLength: 1}}
                                                 viewport={{once: true}} transition={{duration: 0.5, delay: 0.5, ease: EASE}}/>
                                </svg>
                            </span>
                            <motion.span className={classes.free}
                                         initial={reduce ? false : {opacity: 0, scale: 0.6, y: 10}}
                                         whileInView={{opacity: 1, scale: 1, y: 0}} viewport={{once: true}}
                                         transition={{type: 'spring', stiffness: 260, damping: 16, delay: 0.95}}>
                                {translate('welcome_free')}
                            </motion.span>
                        </div>
                        <p className={classes.note}>{translate('welcome_basic_note')}</p>

                        <ul className={classes.list}>
                            {BASIC.map((k, i) => (
                                <motion.li key={k} custom={i} variants={item} initial={initial} whileInView='show'
                                           viewport={{once: true}}>
                                    <span className={classes.tick}><Tick/></span>
                                    {translate(k)}
                                </motion.li>
                            ))}
                        </ul>

                        <motion.button type='button' className={classes.button} onClick={onFree}
                                       whileHover={reduce ? undefined : {scale: 1.02}} whileTap={{scale: 0.97}}>
                            <span className={classes.label}>{translate('welcome_basic_cta')}</span>
                            <svg className={classes.label} width='16' height='16' viewBox='0 0 16 16' aria-hidden='true'>
                                <path d='M3 8h10M9 4l4 4-4 4' fill='none' stroke='currentColor' strokeWidth='1.8'
                                      strokeLinecap='round' strokeLinejoin='round'/>
                            </svg>
                        </motion.button>
                    </div>
                </motion.article>

                <motion.article className={classNames(classes.card, classes.pro)} aria-disabled='true'
                                style={{rotateX: pro.rotateX, rotateY: pro.rotateY}}
                                onMouseMove={pro.onMove} onMouseLeave={pro.onLeave}
                                initial={reduce ? false : {opacity: 0, y: 50}} whileInView={{opacity: 1, y: 0}}
                                viewport={{once: true, amount: 0.25}} transition={{duration: 0.9, ease: EASE, delay: 0.12}}>
                    <div className={classNames(classes.body, classes.proBody)}>
                        <motion.span className={classes.shine} style={{background: pro.light}} aria-hidden='true'/>
                        <div className={classes.top}>
                            <h3 className={classes.name}>Pro</h3>
                            <span className={classes.soon}>
                                <motion.span className={classes.dot} aria-hidden='true'
                                             animate={reduce ? undefined : {opacity: [1, 0.25, 1], scale: [1, 0.8, 1]}}
                                             transition={{duration: 1.6, repeat: Infinity}}/>
                                {translate('welcome_soon')}
                            </span>
                        </div>
                        <p className={classes.sub}>{translate('welcome_pro_text')}</p>

                        <motion.div className={classes.lock} aria-hidden='true'
                                    animate={reduce ? undefined : {rotate: [0, -8, 8, -4, 0]}}
                                    transition={{duration: 0.8, repeat: Infinity, repeatDelay: 3.5}}>
                            <Lock/>
                        </motion.div>
                        <div className={classes.price} style={{minHeight: 'auto', marginTop: 12}}>
                            <span className={classes.proPrice}>$10<small>{translate('welcome_per_month')}</small></span>
                        </div>
                        <p className={classes.note}>{translate('welcome_pro_note')}</p>

                        <ul className={classNames(classes.list, classes.proList)}>
                            {['welcome_pro_1', 'welcome_pro_2'].map((k) => (
                                <li key={k}>
                                    <span className={classNames(classes.tick, classes.proTick)}><Tick/></span>
                                    {translate(k)}
                                </li>
                            ))}
                            {[72, 54, 64, 46].map((w) => (
                                <li key={w} aria-hidden='true'>
                                    <span className={classNames(classes.tick, classes.proTick)}><Lock size={11}/></span>
                                    <span className={classes.ghost} style={{width: `${w}%`}}/>
                                </li>
                            ))}
                        </ul>

                        <button type='button' className={classes.buttonOff} disabled>
                            <Lock size={16}/>
                            {translate('welcome_soon')}
                        </button>
                    </div>
                </motion.article>
            </div>
        </section>
    );
});

WelcomePlansComponent.displayName = 'WelcomePlansComponent';

export default WelcomePlansComponent;
