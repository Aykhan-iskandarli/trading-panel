import {MouseEvent as ReactMouseEvent, useCallback, useMemo, useRef} from 'react';
import {
    motion, useMotionTemplate, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, Variants,
} from 'framer-motion';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import logo from 'assets/logo/logo-160.jpg';
import WelcomeWhyComponent from './welcome-why.component';
import WelcomePlansComponent from './welcome-plans.component';
import {useWelcomeStyles} from './welcome.style';
import {useWelcomeWhyStyles} from './welcome-why.style';
import {IWelcome} from './auth-gate';

const EASE = [0.22, 1, 0.36, 1] as const;
const TICKERS = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'BTCUSD', 'ETHUSD', 'XAGUSD', 'NAS100', 'US30', 'SPX500',
    'GER40', 'USOIL', 'AUDUSD', 'USDCAD', 'EURJPY', 'GBPJPY'];

// One calm, rising price line drawn across the hero (original drawing, not market data).
const makePath = (): string => {
    let seed = 7;
    const next = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
    const pts: [number, number][] = [];
    let y = 300;
    for (let i = 0; i <= 60; i++) {
        y += (next() - 0.58) * 34;
        y = Math.min(380, Math.max(60, y));
        pts.push([i * (1200 / 60), y]);
    }
    return pts.map(([x, py], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${py.toFixed(1)}`).join(' ');
};

const word: Variants = {
    hidden: {opacity: 0, y: 28, filter: 'blur(14px)'},
    show: (i: number) => ({opacity: 1, y: 0, filter: 'blur(0px)', transition: {duration: 0.9, ease: EASE, delay: 0.25 + i * 0.07}}),
};
const rise: Variants = {
    hidden: {opacity: 0, y: 24},
    show: (d: number = 0) => ({opacity: 1, y: 0, transition: {duration: 0.8, ease: EASE, delay: d}}),
};

// The first page a visitor sees: a gift to the country's traders, then the two plans.
// Choosing the free plan (or "Sign in") leads to the login page.
function WelcomeComponent({onChoose, onSignin}: IWelcome) {
    const classes = useWelcomeStyles();
    const why = useWelcomeWhyStyles();
    const translate = useLocalization();
    const reduce = !!useReducedMotion();
    const path = useMemo(makePath, []);
    const plansRef = useRef<HTMLElement>(null);
    // The app keeps the body from scrolling (the chart fills the screen): this page scrolls itself.
    const pageRef = useRef<HTMLDivElement>(null);

    // A soft light that follows the pointer over the hero.
    const mx = useMotionValue(50);
    const my = useMotionValue(30);
    const sx = useSpring(mx, {stiffness: 60, damping: 20});
    const sy = useSpring(my, {stiffness: 60, damping: 20});
    const spot = useMotionTemplate`radial-gradient(600px circle at ${sx}% ${sy}%, rgba(41, 98, 255, 0.16), transparent 60%)`;
    const handleMove = useCallback((e: ReactMouseEvent<HTMLElement>) => {
        if (reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        mx.set(((e.clientX - r.left) / r.width) * 100);
        my.set(((e.clientY - r.top) / r.height) * 100);
    }, [reduce, mx, my]);

    // The hero drifts and fades a little as the plans scroll in.
    const {scrollY, scrollYProgress} = useScroll({container: pageRef});
    const progress = useSpring(scrollYProgress, {stiffness: 120, damping: 30});
    const heroY = useTransform(scrollY, [0, 600], [0, reduce ? 0 : -60]);
    const heroFade = useTransform(scrollY, [0, 500], [1, reduce ? 1 : 0.35]);

    const handleCta = useCallback(() => {
        plansRef.current?.scrollIntoView({behavior: reduce ? 'auto' : 'smooth', block: 'start'});
    }, [reduce]);
    const handleFree = useCallback(() => onChoose('free'), [onChoose]);

    const title1 = translate('welcome_title_1').split(' ');
    const title2 = translate('welcome_title_2').split(' ');
    const initial = reduce ? 'show' : 'hidden';

    return (
        <div className={classes.page} ref={pageRef}>
            <motion.div className={classes.progress} style={{scaleX: progress}} aria-hidden='true'/>
            <motion.header className={classes.nav} initial={{opacity: 0, y: -12}} animate={{opacity: 1, y: 0}}
                           transition={{duration: 0.6, ease: EASE}}>
                <div className={classes.brand}>
                    <img src={logo} alt='' className={classes.brandLogo}/>
                    <span>ZEN Chart</span>
                </div>
                <button type='button' className={classes.navButton} onClick={onSignin}>{translate('welcome_signin')}</button>
            </motion.header>

            <section className={classes.hero} onMouseMove={handleMove}>
                <motion.div className={classes.spot} style={{background: spot}} aria-hidden='true'/>
                <div className={classes.grid} aria-hidden='true'/>
                <svg className={classes.line} viewBox='0 0 1200 420' preserveAspectRatio='none' aria-hidden='true'>
                    <defs>
                        <linearGradient id='zenWelcomeStroke' x1='0' x2='1'>
                            <stop offset='0' stopColor='#2962FF' stopOpacity='0'/>
                            <stop offset='0.45' stopColor='#2962FF'/>
                            <stop offset='1' stopColor='#22D3A6'/>
                        </linearGradient>
                        <linearGradient id='zenWelcomeArea' x1='0' x2='0' y1='0' y2='1'>
                            <stop offset='0' stopColor='#22D3A6' stopOpacity='0.18'/>
                            <stop offset='1' stopColor='#22D3A6' stopOpacity='0'/>
                        </linearGradient>
                        <filter id='zenWelcomeGlow' x='-10%' y='-50%' width='120%' height='200%'>
                            <feGaussianBlur stdDeviation='6'/>
                        </filter>
                    </defs>
                    <motion.path d={`${path} L1200 420 L0 420 Z`} fill='url(#zenWelcomeArea)'
                                 initial={{opacity: 0}} animate={{opacity: 1}} transition={{duration: 1.2, delay: reduce ? 0 : 1.9}}/>
                    <motion.path d={path} fill='none' stroke='url(#zenWelcomeStroke)' strokeWidth={10} filter='url(#zenWelcomeGlow)'
                                 opacity={0.45} initial={{pathLength: reduce ? 1 : 0}} animate={{pathLength: 1}}
                                 transition={{duration: 2.4, ease: 'easeInOut', delay: 0.3}}/>
                    <motion.path d={path} fill='none' stroke='url(#zenWelcomeStroke)' strokeWidth={2.2} strokeLinecap='round'
                                 initial={{pathLength: reduce ? 1 : 0}} animate={{pathLength: 1}}
                                 transition={{duration: 2.4, ease: 'easeInOut', delay: 0.3}}/>
                </svg>

                <motion.div className={classes.heroInner} style={{y: heroY, opacity: heroFade}}>
                    <motion.div className={classes.gift} variants={rise} initial={initial} animate='show' custom={0.1}>
                        <span className={classes.flag} aria-hidden='true'><i/><i/><i/></span>
                        {translate('welcome_gift')}
                    </motion.div>
                    <h1 className={classes.title}>
                        <span className={classes.titleLine}>
                            {title1.map((w, i) => (
                                <motion.span key={`a${i}`} className={classes.word} variants={word} initial={initial} animate='show' custom={i}>
                                    {w}
                                </motion.span>
                            ))}
                        </span>
                        <span className={classNames(classes.titleLine, classes.titleAccent)}>
                            {title2.map((w, i) => (
                                <motion.span key={`b${i}`} className={classes.word} variants={word} initial={initial} animate='show'
                                             custom={title1.length + i}>
                                    {w}
                                </motion.span>
                            ))}
                        </span>
                    </h1>
                    <motion.p className={classes.text} variants={rise} initial={initial} animate='show' custom={0.9}>
                        {translate('welcome_text')}
                    </motion.p>
                    <motion.div className={classes.ctaRow} variants={rise} initial={initial} animate='show' custom={1.1}>
                        <motion.button type='button' className={classes.cta} onClick={handleCta}
                                       whileHover={reduce ? undefined : {scale: 1.03}} whileTap={{scale: 0.97}}>
                            {translate('welcome_cta')}
                            <svg width='16' height='16' viewBox='0 0 16 16' aria-hidden='true'>
                                <path d='M8 3v10M3.5 8.5 8 13l4.5-4.5' fill='none' stroke='currentColor' strokeWidth='1.6'
                                      strokeLinecap='round' strokeLinejoin='round'/>
                            </svg>
                        </motion.button>
                    </motion.div>
                    <motion.ul className={classes.features} variants={rise} initial={initial} animate='show' custom={1.3}>
                        {['welcome_feature_1', 'welcome_feature_2', 'welcome_feature_3', 'welcome_feature_4'].map((k) => (
                            <li key={k}>{translate(k)}</li>
                        ))}
                    </motion.ul>
                </motion.div>

                <div className={classes.ticker} aria-hidden='true'>
                    <div className={classNames(classes.tickerTrack, {[classes.tickerStill]: reduce})}>
                        {[...TICKERS, ...TICKERS].map((t, i) => <span key={i}>{t}</span>)}
                    </div>
                </div>
            </section>

            <WelcomeWhyComponent reduce={reduce}/>

            <WelcomePlansComponent ref={plansRef} reduce={reduce} onFree={handleFree}/>

            <section className={why.final} aria-labelledby='final-title'>
                <motion.div className={why.finalGlow} aria-hidden='true'
                            animate={reduce ? undefined : {scale: [1, 1.12, 1], opacity: [0.8, 1, 0.8]}}
                            transition={{duration: 6, repeat: Infinity, ease: 'easeInOut'}}/>
                <motion.div initial={reduce ? false : 'hidden'} whileInView='show' viewport={{once: true, amount: 0.5}} variants={rise}>
                    <h2 id='final-title' className={why.finalTitle}>{translate('why_final_title')}</h2>
                    <p className={why.finalText}>{translate('why_final_text')}</p>
                    <motion.button type='button' className={why.finalCta} onClick={handleFree}
                                   whileHover={reduce ? undefined : {scale: 1.04}} whileTap={{scale: 0.97}}>
                        {translate('welcome_basic_cta')}
                    </motion.button>
                </motion.div>
            </section>

            <footer className={classes.footer}>
                <span>© {new Date().getFullYear()} ZEN Chart</span>
                <span>{translate('welcome_footer')}</span>
            </footer>
        </div>
    );
}

export default WelcomeComponent;
