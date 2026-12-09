import {MouseEvent as ReactMouseEvent, ReactNode, useCallback} from 'react';
import {motion, Variants} from 'framer-motion';
import classNames from 'classnames';
import useLocalization from 'assets/lang';
import {useWelcomeWhyStyles} from './welcome-why.style';
import {
    CountUp, DrawVisual, LangVisual, MentorVisual, MobileVisual, PaperVisual, ReplayVisual, SyncVisual, TfVisual,
} from './welcome-visuals.component';
import {IWelcomeWhy} from './auth-gate';

const EASE = [0.22, 1, 0.36, 1] as const;

const rise: Variants = {
    hidden: {opacity: 0, y: 32},
    show: (d: number = 0) => ({opacity: 1, y: 0, transition: {duration: 0.8, ease: EASE, delay: d}}),
};

const Check = () => (
    <svg width='18' height='18' viewBox='0 0 16 16' aria-hidden='true'>
        <path d='M3.5 8.5 6.5 11.5 12.5 4.5' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round'
              strokeLinejoin='round'/>
    </svg>
);

const Cross = () => (
    <svg width='14' height='14' viewBox='0 0 16 16' aria-hidden='true'>
        <path d='M4 4 12 12M12 4 4 12' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round'/>
    </svg>
);

// Between the hero and the plans: why a trader should pick ZEN Chart over the rest.
function WelcomeWhyComponent({reduce}: IWelcomeWhy) {
    const classes = useWelcomeWhyStyles();
    const translate = useLocalization();
    const initial = reduce ? false : 'hidden';
    const inView = {once: true, amount: 0.25};

    // The tile's light and rim follow the pointer.
    const handleTileMove = useCallback((e: ReactMouseEvent<HTMLElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`);
    }, []);

    const stats: {value: ReactNode; label: string}[] = [
        {value: <CountUp to={5} suffix={` ${translate('why_years')}`} reduce={reduce}/>, label: translate('why_stat_history')},
        {value: <CountUp to={11} reduce={reduce}/>, label: translate('why_stat_tf')},
        {value: <CountUp to={4} reduce={reduce}/>, label: translate('why_stat_screens')},
        {value: <CountUp to={4} reduce={reduce}/>, label: translate('why_stat_langs')},
        {value: <CountUp to={0} prefix='$' reduce={reduce}/>, label: translate('why_stat_price')},
    ];

    const tiles = [
        {key: 'replay', wide: true, visual: <ReplayVisual reduce={reduce}/>},
        {key: 'tf', wide: false, visual: <TfVisual reduce={reduce}/>},
        {key: 'sync', wide: false, visual: <SyncVisual reduce={reduce}/>},
        {key: 'draw', wide: false, visual: <DrawVisual reduce={reduce}/>},
        {key: 'lang', wide: false, visual: <LangVisual reduce={reduce}/>},
        {key: 'paper', wide: true, visual: <PaperVisual reduce={reduce}/>},
        {key: 'mobile', wide: false, visual: <MobileVisual reduce={reduce}/>},
    ];

    const rows = [
        {k: 'why_cmp_1', them: 'why_cmp_paid'},
        {k: 'why_cmp_2', them: 'why_cmp_paid'},
        {k: 'why_cmp_3', them: 'why_cmp_paid'},
        {k: 'why_cmp_4', them: 'why_cmp_no'},
        {k: 'why_cmp_5', them: 'why_cmp_sub', us: 'welcome_free'},
    ];

    return (
        <>
            <motion.div className={classes.stats} initial={initial} whileInView='show' viewport={inView} variants={rise}>
                {stats.map((s) => (
                    <div key={s.label} className={classes.stat}>
                        <span className={classes.statValue}>{s.value}</span>
                        <span className={classes.statLabel}>{s.label}</span>
                    </div>
                ))}
            </motion.div>

            <section className={classes.section} aria-labelledby='why-title'>
                <motion.div className={classes.head} initial={initial} whileInView='show' viewport={inView} variants={rise}>
                    <span className={classes.kicker}>{translate('why_kicker')}</span>
                    <h2 id='why-title' className={classes.title}>{translate('why_title')}</h2>
                    <p className={classes.text}>{translate('why_text')}</p>
                </motion.div>
                <div className={classes.bento}>
                    {tiles.map((t, i) => (
                        <motion.article key={t.key} className={classNames(classes.tile, {[classes.wide]: t.wide})}
                                        onMouseMove={handleTileMove}
                                        initial={initial} whileInView='show' viewport={{once: true, amount: 0.2}}
                                        variants={rise} custom={(i % 3) * 0.1}>
                            <div className={classes.visual}>{t.visual}</div>
                            <h3 className={classes.tileTitle}>{translate(`why_${t.key}_title`)}</h3>
                            <p className={classes.tileText}>{translate(`why_${t.key}_text`)}</p>
                        </motion.article>
                    ))}
                </div>
            </section>

            <section className={classes.section} aria-labelledby='cmp-title'>
                <motion.div className={classes.head} initial={initial} whileInView='show' viewport={inView} variants={rise}>
                    <span className={classes.kicker}>{translate('why_cmp_kicker')}</span>
                    <h2 id='cmp-title' className={classes.title}>{translate('why_cmp_title')}</h2>
                </motion.div>
                <motion.div className={classes.compare} role='table' initial={initial} whileInView='show' viewport={inView}
                            variants={rise}>
                    <div className={classNames(classes.cmpRow, classes.cmpHead)} role='row'>
                        <span role='columnheader'/>
                        <span role='columnheader' className={classes.cmpUsHead}>ZEN Chart</span>
                        <span role='columnheader'>{translate('why_cmp_usual')}</span>
                    </div>
                    {rows.map((r, i) => (
                        <motion.div key={r.k} className={classes.cmpRow} role='row'
                                    initial={reduce ? false : {opacity: 0, x: -16}} whileInView={{opacity: 1, x: 0}}
                                    viewport={{once: true}} transition={{duration: 0.5, ease: EASE, delay: 0.15 + i * 0.08}}>
                            <span role='cell' className={classes.cmpFeature}>{translate(r.k)}</span>
                            <span role='cell' className={classes.cmpUs}><Check/>{r.us ? translate(r.us) : translate('why_cmp_yes')}</span>
                            <span role='cell' className={classes.cmpThem}><Cross/>{translate(r.them)}</span>
                        </motion.div>
                    ))}
                </motion.div>
            </section>

            <section className={classes.section} aria-labelledby='mentor-title'>
                <motion.div className={classes.mentor} initial={initial} whileInView='show' viewport={inView} variants={rise}>
                    <motion.span className={classes.mentorRing} aria-hidden='true'
                                 animate={reduce ? undefined : {rotate: 360}}
                                 transition={{duration: 9, repeat: Infinity, ease: 'linear'}}/>
                    <div className={classes.mentorBody}>
                        <div>
                            <span className={classes.mentorKicker}>VIP · Mentorship</span>
                            <h2 id='mentor-title' className={classes.mentorTitle}>{translate('why_mentor_title')}</h2>
                            <p className={classes.mentorText}>{translate('why_mentor_text')}</p>
                            <p className={classes.mentorNote}>{translate('why_mentor_note')}</p>
                        </div>
                        <div className={classes.mentorChart}><MentorVisual reduce={reduce}/></div>
                    </div>
                </motion.div>
            </section>
        </>
    );
}

export default WelcomeWhyComponent;
