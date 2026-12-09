import {useMemo} from 'react';
import colors from 'assets/styles/abstracts/color';
import {useLoginScreenStyles} from './login-screen.style';

const COUNT = 56;
const W = 1000;
const H = 360;
const STEP = W / COUNT;

interface ICandle {
    o: number;
    h: number;
    l: number;
    c: number;
}

// A fixed seed: the same calm chart on every visit (it is decoration, not data).
const random = (seed: number) => () => {
    seed |= 0;
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const makeCandles = (): ICandle[] => {
    const next = random(20261209);
    const list: ICandle[] = [];
    let price = 100;
    for (let i = 0; i < COUNT; i++) {
        const o = price;
        const c = o + (next() - 0.44) * 6;      // a gentle upward drift
        const h = Math.max(o, c) + next() * 3;
        const l = Math.min(o, c) - next() * 3;
        list.push({o, h, l, c});
        price = c;
    }
    return list;
};

// The left side of the login page: an original candlestick drawing that builds up bar by bar.
function LoginHeroComponent() {
    const classes = useLoginScreenStyles();
    const candles = useMemo(makeCandles, []);
    const max = Math.max(...candles.map((c) => c.h));
    const min = Math.min(...candles.map((c) => c.l));
    const y = (v: number) => 16 + ((max - v) / (max - min)) * (H - 32);
    const last = candles[candles.length - 1];

    return (
        <svg className={classes.heroChart} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio='none' aria-hidden='true'>
            <defs>
                <linearGradient id='zenLoginFade' x1='0' x2='1' y1='0' y2='0'>
                    <stop offset='0' stopColor='#fff' stopOpacity='0'/>
                    <stop offset='0.18' stopColor='#fff' stopOpacity='1'/>
                </linearGradient>
                <mask id='zenLoginMask'>
                    <rect width={W} height={H} fill='url(#zenLoginFade)'/>
                </mask>
            </defs>
            <g mask='url(#zenLoginMask)'>
                {[0.25, 0.5, 0.75].map((f) => (
                    <line key={f} x1={0} x2={W} y1={H * f} y2={H * f} stroke='rgba(255,255,255,0.05)'/>
                ))}
                {candles.map((c, i) => {
                    const up = c.c >= c.o;
                    const color = up ? colors.bull : colors.bear;
                    const x = i * STEP + STEP / 2;
                    const top = y(Math.max(c.o, c.c));
                    const body = Math.max(1.5, Math.abs(y(c.o) - y(c.c)));
                    return (
                        <g key={i} className={classes.heroCandle} style={{animationDelay: `${i * 28}ms`}}>
                            <line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth={1.4}/>
                            <rect x={x - STEP * 0.32} y={top} width={STEP * 0.64} height={body} fill={color} rx={1}/>
                        </g>
                    );
                })}
                <line x1={0} x2={W} y1={y(last.c)} y2={y(last.c)} stroke={colors.bull} strokeDasharray='3 5'
                      className={classes.heroPrice}/>
            </g>
        </svg>
    );
}

export default LoginHeroComponent;
