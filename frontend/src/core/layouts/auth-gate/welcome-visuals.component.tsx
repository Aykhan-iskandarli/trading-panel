import {useEffect, useMemo, useRef, useState} from 'react';
import {animate, AnimatePresence, motion, useInView} from 'framer-motion';
import classNames from 'classnames';
import {useWelcomeWhyStyles} from './welcome-why.style';
import {ICountUp, IVisual} from './auth-gate';

const GREEN = '#22D3A6';
const RED = '#F23645';
const BLUE = '#2962FF';
const GOLD = '#F5C451';
const GRID = 'rgba(255,255,255,0.05)';

interface ICandle {
    o: number;
    c: number;
    h: number;
    l: number;
}

// Seeded made-up candles (a drawing, not market data): the same picture on every visit.
const makeCandles = (count: number, seed: number, drift = -0.1): ICandle[] => {
    let s = seed;
    const next = () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
    };
    const out: ICandle[] = [];
    let price = 100;
    for (let i = 0; i < count; i++) {
        const o = price;
        const c = o + (next() - 0.5 + drift) * 9;
        out.push({o, c, h: Math.max(o, c) + next() * 4, l: Math.min(o, c) - next() * 4});
        price = c;
    }
    return out;
};

// Price -> y inside a box of the given height (higher price = higher on screen).
const scaler = (candles: ICandle[], height: number, pad: number) => {
    const hi = Math.max(...candles.map((c) => c.h));
    const lo = Math.min(...candles.map((c) => c.l));
    return (p: number) => pad + ((hi - p) / (hi - lo || 1)) * (height - pad * 2);
};

const Candle = ({c, x, w, y}: {c: ICandle; x: number; w: number; y: (p: number) => number}) => {
    const up = c.c >= c.o;
    const color = up ? GREEN : RED;
    const top = y(Math.max(c.o, c.c));
    return (
        <g>
            <line x1={x + w / 2} x2={x + w / 2} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth={1.2}/>
            <rect x={x} y={top} width={w} height={Math.max(1.5, y(Math.min(c.o, c.c)) - top)} rx={1} fill={color}/>
        </g>
    );
};

const Grid = ({w, h}: {w: number; h: number}) => (
    <g stroke={GRID} strokeWidth={1}>
        {[1, 2, 3].map((i) => <line key={`h${i}`} x1={0} x2={w} y1={(h / 4) * i} y2={(h / 4) * i}/>)}
        {[1, 2, 3, 4, 5].map((i) => <line key={`v${i}`} y1={0} y2={h} x1={(w / 6) * i} x2={(w / 6) * i}/>)}
    </g>
);

// Bar replay: the candles come in one by one, then the history starts over.
export const ReplayVisual = ({reduce}: IVisual) => {
    const candles = useMemo(() => makeCandles(18, 11, 0.12), []);
    const W = 360;
    const H = 180;
    const y = useMemo(() => scaler(candles, H, 18), [candles]);
    const step = W / candles.length;
    const cycle = 7;
    return (
        <svg viewBox={`0 0 ${W} ${H}`} width='100%' height='100%' preserveAspectRatio='xMidYMid meet' aria-hidden='true'>
            <Grid w={W} h={H}/>
            {candles.map((c, i) => {
                const at = (i / candles.length) * 0.78;
                return (
                    <motion.g key={i} style={{originY: 1}}
                              initial={{opacity: reduce ? 1 : 0}}
                              animate={reduce ? undefined : {opacity: [0, 0, 1, 1, 0]}}
                              transition={reduce ? undefined : {duration: cycle, times: [0, at, at + 0.02, 0.93, 1], repeat: Infinity}}>
                        <Candle c={c} x={i * step + step * 0.2} w={step * 0.6} y={y}/>
                    </motion.g>
                );
            })}
            {!reduce && (
                <motion.line y1={0} y2={H} stroke={BLUE} strokeWidth={1.5} strokeDasharray='4 4'
                             animate={{x1: [0, W * 0.8, W * 0.8, 0], x2: [0, W * 0.8, W * 0.8, 0], opacity: [1, 1, 0, 0]}}
                             transition={{duration: cycle, times: [0, 0.8, 0.93, 1], repeat: Infinity, ease: 'linear'}}/>
            )}
        </svg>
    );
};

// Four charts, one crosshair: the line moves on every pane at once.
export const SyncVisual = ({reduce}: IVisual) => {
    const sets = useMemo(() => [makeCandles(16, 5, 0.08), makeCandles(16, 29, 0.05), makeCandles(16, 61, -0.06),
        makeCandles(16, 83, 0.1)], []);
    const W = 176;
    const H = 84;
    const GAP = 8;
    const scales = useMemo(() => sets.map((c) => scaler(c, H, 8)), [sets]);
    const step = W / sets[0].length;
    const sweep = reduce ? undefined : {x1: [24, 150, 24], x2: [24, 150, 24]};
    return (
        <svg viewBox={`0 0 ${W * 2 + GAP} ${H * 2 + GAP}`} width='100%' height='100%' preserveAspectRatio='xMidYMid meet'
             aria-hidden='true'>
            {sets.map((list, k) => (
                <g key={k} transform={`translate(${(k % 2) * (W + GAP)} ${Math.floor(k / 2) * (H + GAP)})`}>
                    <rect x={0} y={0} width={W} height={H} rx={4} fill='rgba(255,255,255,0.02)' stroke='rgba(255,255,255,0.06)'/>
                    {list.map((c, i) => <Candle key={i} c={c} x={i * step + step * 0.22} w={step * 0.56} y={scales[k]}/>)}
                    <motion.line x1={88} x2={88} y1={0} y2={H} stroke='rgba(255,255,255,0.6)' strokeWidth={1} strokeDasharray='3 3'
                                 animate={sweep} transition={{duration: 6, repeat: Infinity, ease: 'easeInOut'}}/>
                </g>
            ))}
        </svg>
    );
};

// Demo trading: a long position, its stop and target on the chart, the P&L ticking.
export const PaperVisual = ({reduce}: IVisual) => {
    const classes = useWelcomeWhyStyles();
    const candles = useMemo(() => makeCandles(20, 47, 0.18), []);
    const W = 360;
    const H = 180;
    const y = useMemo(() => scaler(candles, H, 16), [candles]);
    const step = W / candles.length;
    const entry = candles[6].c;
    const [pnl, setPnl] = useState(128.4);
    useEffect(() => {
        if (reduce) return undefined;
        const id = window.setInterval(() => setPnl((v) => Math.max(40, v + (Math.random() - 0.38) * 22)), 900);
        return () => window.clearInterval(id);
    }, [reduce]);
    return (
        <>
            <svg viewBox={`0 0 ${W} ${H}`} width='100%' height='100%' preserveAspectRatio='xMidYMid meet' aria-hidden='true'>
                <Grid w={W} h={H}/>
                <rect x={step * 6} y={y(entry) - 46} width={W - step * 6} height={46} fill='rgba(34,211,166,0.1)'/>
                <rect x={step * 6} y={y(entry)} width={W - step * 6} height={26} fill='rgba(242,54,69,0.1)'/>
                {candles.map((c, i) => <Candle key={i} c={c} x={i * step + step * 0.22} w={step * 0.56} y={y}/>)}
                <line x1={step * 6} x2={W} y1={y(entry)} y2={y(entry)} stroke={BLUE} strokeWidth={1.5}/>
            </svg>
            <span className={classes.pnl}>
                <span className={classes.pnlLabel}>P&amp;L</span>+${pnl.toFixed(2)}
            </span>
        </>
    );
};

// Drawing tools: a trend line draws itself, then the Fib levels fade in.
export const DrawVisual = ({reduce}: IVisual) => {
    const candles = useMemo(() => makeCandles(20, 71, -0.05), []);
    const W = 360;
    const H = 180;
    const y = useMemo(() => scaler(candles, H, 16), [candles]);
    const step = W / candles.length;
    const levels = [0.2, 0.38, 0.5, 0.62, 0.8];
    const cycle = {duration: 5, repeat: Infinity, repeatDelay: 0.6};
    return (
        <svg viewBox={`0 0 ${W} ${H}`} width='100%' height='100%' preserveAspectRatio='xMidYMid meet' aria-hidden='true'>
            <g opacity={0.45}>
                {candles.map((c, i) => <Candle key={i} c={c} x={i * step + step * 0.22} w={step * 0.56} y={y}/>)}
            </g>
            {levels.map((l, i) => (
                <motion.g key={l} initial={{opacity: reduce ? 1 : 0}}
                          animate={reduce ? undefined : {opacity: [0, 0, 1, 1, 0]}}
                          transition={reduce ? undefined : {...cycle, times: [0, 0.35 + i * 0.06, 0.45 + i * 0.06, 0.9, 1]}}>
                    <line x1={30} x2={W - 20} y1={H * l} y2={H * l} stroke={i === 2 ? GOLD : 'rgba(110,139,255,0.7)'} strokeWidth={1}/>
                    <text x={W - 22} y={H * l - 4} textAnchor='end' fontSize={10} fill='rgba(255,255,255,0.55)'>
                        {(1 - (l - 0.2) / 0.6).toFixed(3)}
                    </text>
                </motion.g>
            ))}
            <motion.path d={`M30 ${H * 0.8} L${W - 20} ${H * 0.2}`} stroke={GREEN} strokeWidth={2} strokeLinecap='round' fill='none'
                         initial={{pathLength: reduce ? 1 : 0}}
                         animate={reduce ? undefined : {pathLength: [0, 1, 1, 0]}}
                         transition={reduce ? undefined : {...cycle, times: [0, 0.3, 0.9, 1]}}/>
            <circle cx={30} cy={H * 0.8} r={4} fill={GREEN}/>
            <motion.circle cx={W - 20} cy={H * 0.2} r={4} fill={GREEN} initial={{opacity: reduce ? 1 : 0}}
                           animate={reduce ? undefined : {opacity: [0, 0, 1, 1, 0]}}
                           transition={reduce ? undefined : {...cycle, times: [0, 0.28, 0.3, 0.9, 1]}}/>
        </svg>
    );
};

const TFS = ['1s', '5s', '15s', '1m', '5m', '15m', '1H', '4H', 'D', 'W', 'M'];

// Every timeframe from seconds to a month: the highlight walks through them.
export const TfVisual = ({reduce}: IVisual) => {
    const classes = useWelcomeWhyStyles();
    const [on, setOn] = useState(3);
    useEffect(() => {
        if (reduce) return undefined;
        const id = window.setInterval(() => setOn((v) => (v + 1) % TFS.length), 850);
        return () => window.clearInterval(id);
    }, [reduce]);
    return (
        <div className={classes.tfRow} aria-hidden='true'>
            {TFS.map((tf, i) => (
                <span key={tf} className={classNames(classes.tfPill, {[classes.tfPillOn]: i === on})}>
                    {i === on && <motion.span layoutId='zenTfBubble' className={classes.tfBubble}
                                              transition={{type: 'spring', stiffness: 380, damping: 30}}/>}
                    <span className={classes.tfLabel}>{tf}</span>
                </span>
            ))}
        </div>
    );
};

const WORDS = [
    {lang: 'AZ', text: 'Xoş gəldin'},
    {lang: 'EN', text: 'Welcome'},
    {lang: 'RU', text: 'Добро пожаловать'},
    {lang: 'TR', text: 'Hoş geldin'},
];

// The panel speaks four languages: the greeting turns through them.
export const LangVisual = ({reduce}: IVisual) => {
    const classes = useWelcomeWhyStyles();
    const [i, setI] = useState(0);
    useEffect(() => {
        if (reduce) return undefined;
        const id = window.setInterval(() => setI((v) => (v + 1) % WORDS.length), 1800);
        return () => window.clearInterval(id);
    }, [reduce]);
    return (
        <div className={classes.lang} aria-hidden='true'>
            <AnimatePresence mode='popLayout' initial={false}>
                <motion.span key={WORDS[i].text} className={classes.langWord}
                             initial={{opacity: 0, y: 24, filter: 'blur(8px)'}}
                             animate={{opacity: 1, y: 0, filter: 'blur(0px)'}}
                             exit={{opacity: 0, y: -24, filter: 'blur(8px)'}}
                             transition={{duration: 0.5, ease: [0.22, 1, 0.36, 1]}}>
                    {WORDS[i].text}
                </motion.span>
            </AnimatePresence>
            <div className={classes.langTags}>
                {WORDS.map((w, k) => <span key={w.lang} className={classNames({[classes.langTagOn]: k === i})}>{w.lang}</span>)}
            </div>
        </div>
    );
};

// Mentorship: the ZEN indicator's divergence marks over two correlated charts (a drawing).
export const MentorVisual = ({reduce}: IVisual) => {
    const candles = useMemo(() => makeCandles(26, 93, 0.02), []);
    const W = 400;
    const H = 300;
    const y = useMemo(() => scaler(candles, H, 40), [candles]);
    const step = W / candles.length;
    const hi = candles.reduce((m, c, i) => (c.h > candles[m].h ? i : m), 0);
    const lo = candles.reduce((m, c, i) => (c.l < candles[m].l ? i : m), 0);
    const pulse = reduce ? undefined : {r: [5, 11, 5], opacity: [0.9, 0.2, 0.9]};
    return (
        <svg viewBox={`0 0 ${W} ${H}`} width='100%' height='100%' preserveAspectRatio='xMidYMid meet' aria-hidden='true'>
            <Grid w={W} h={H}/>
            <rect x={step * (lo - 2)} y={y(candles[lo].l) - 10} width={step * 6} height={30} rx={4}
                  fill='rgba(33,150,243,0.14)' stroke='rgba(33,150,243,0.5)'/>
            {candles.map((c, i) => <Candle key={i} c={c} x={i * step + step * 0.22} w={step * 0.56} y={y}/>)}
            {[{i: hi, side: -1, color: RED}, {i: lo, side: 1, color: GREEN}].map(({i, side, color}) => {
                const cy = side < 0 ? y(candles[i].h) - 16 : y(candles[i].l) + 16;
                return (
                    <g key={i}>
                        <motion.circle cx={i * step + step / 2} cy={cy} r={5} fill={color} animate={pulse}
                                       transition={{duration: 2, repeat: Infinity}}/>
                        <text x={i * step + step / 2} y={side < 0 ? cy - 12 : cy + 20} textAnchor='middle'
                              fontSize={11} fontWeight={600} fill={color}>SMT</text>
                    </g>
                );
            })}
            <text x={12} y={22} fontSize={12} fontWeight={600} fill={GOLD}>ZEN</text>
        </svg>
    );
};

// On the phone too: a small handset with the chart, the price ticking on the last candle.
export const MobileVisual = ({reduce}: IVisual) => {
    const candles = useMemo(() => makeCandles(12, 37, 0.15), []);
    const W = 110;
    const H = 120;
    const y = useMemo(() => scaler(candles, H, 10), [candles]);
    const step = W / candles.length;
    const last = candles[candles.length - 1];
    return (
        <svg viewBox='0 0 200 200' width='100%' height='100%' preserveAspectRatio='xMidYMid meet' aria-hidden='true'>
            <motion.g animate={reduce ? undefined : {y: [0, -6, 0]}} transition={{duration: 4, repeat: Infinity, ease: 'easeInOut'}}>
                <rect x={62} y={14} width={76} height={172} rx={14} fill='#0E0E11' stroke='rgba(255,255,255,0.22)' strokeWidth={1.5}/>
                <rect x={88} y={20} width={24} height={5} rx={2.5} fill='rgba(255,255,255,0.18)'/>
                <rect x={70} y={32} width={60} height={12} rx={6} fill='rgba(255,255,255,0.08)'/>
                <text x={76} y={41} fontSize={7} fontWeight={600} fill='#fff'>XAUUSD · 15m</text>
                <g transform='translate(45 50) scale(1 1)'>
                    <svg x={20} y={0} width={70} height={110} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio='none'>
                        {candles.map((c, i) => <Candle key={i} c={c} x={i * step + step * 0.2} w={step * 0.6} y={y}/>)}
                        <motion.line x1={0} x2={W} y1={y(last.c)} y2={y(last.c)} stroke={GREEN} strokeWidth={0.8} strokeDasharray='2 2'
                                     animate={reduce ? undefined : {opacity: [1, 0.3, 1]}} transition={{duration: 1.4, repeat: Infinity}}/>
                    </svg>
                </g>
                <rect x={70} y={166} width={60} height={12} rx={6} fill='rgba(255,255,255,0.08)'/>
                <circle cx={124} cy={172} r={4} fill='#F2F2F2'/>
            </motion.g>
        </svg>
    );
};

// A number that counts up once it scrolls into view.
export const CountUp = ({to, prefix = '', suffix = '', reduce}: ICountUp) => {
    const ref = useRef<HTMLSpanElement>(null);
    const seen = useInView(ref, {once: true, amount: 0.8});
    const [value, setValue] = useState(reduce ? to : 0);
    useEffect(() => {
        if (!seen || reduce) return undefined;
        const controls = animate(0, to, {duration: 1.6, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setValue(Math.round(v))});
        return () => controls.stop();
    }, [seen, reduce, to]);
    return <span ref={ref}>{prefix}{value}{suffix}</span>;
};
