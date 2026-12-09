import {ReactNode, useId} from 'react';

// Round symbol logos as TradingView shows them: a flat disc with stacked bars for metals (cubes for copper),
// the index's number, the coin's mark, and for a currency pair two overlapping round flags (base in front).
// Drawn here from scratch; national flags are public designs, simplified to read at 18-28px.

// Every flag is drawn on a 24 x 24 square, clipped to the circle.
const UNION = (
    <g>
        <rect width='24' height='24' fill='#1F3F8F'/>
        <path d='M0 0L24 24M24 0L0 24' stroke='#FFFFFF' strokeWidth='5'/>
        <path d='M0 0L24 24M24 0L0 24' stroke='#C8102E' strokeWidth='1.8'/>
        <path d='M12 0V24M0 12H24' stroke='#FFFFFF' strokeWidth='7'/>
        <path d='M12 0V24M0 12H24' stroke='#C8102E' strokeWidth='4'/>
    </g>
);

const FLAGS: Record<string, ReactNode> = {
    EUR: (
        <g>
            <rect width='24' height='24' fill='#2D4FB5'/>
            {Array.from({length: 12}, (_, i) => {
                const a = (i / 12) * Math.PI * 2;
                return <circle key={i} cx={12 + 6.6 * Math.cos(a)} cy={12 + 6.6 * Math.sin(a)} r='1.25' fill='#FFD33D'/>;
            })}
        </g>
    ),
    USD: (
        <g>
            <rect width='24' height='24' fill='#FFFFFF'/>
            {Array.from({length: 7}, (_, i) => <rect key={i} y={i * 3.7} width='24' height='1.85' fill='#D22F3A'/>)}
            <rect width='12' height='12.9' fill='#2F3B7A'/>
            {[[3, 3], [7, 3], [5, 6], [3, 9], [7, 9], [9.5, 6]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r='0.8' fill='#FFFFFF'/>)}
        </g>
    ),
    GBP: UNION,
    AUD: (
        <g>
            <rect width='24' height='24' fill='#1F3F8F'/>
            <g transform='scale(0.5)'>{UNION}</g>
            <circle cx='6' cy='18' r='1.9' fill='#FFFFFF'/>
            {[[18, 5], [21, 11], [16, 14], [18, 20]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r='1.2' fill='#FFFFFF'/>)}
        </g>
    ),
    NZD: (
        <g>
            <rect width='24' height='24' fill='#1F3F8F'/>
            <g transform='scale(0.5)'>{UNION}</g>
            {[[18, 5], [21, 11], [15, 12], [18, 20]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r='1.3' fill='#D22F3A' stroke='#FFFFFF' strokeWidth='0.5'/>)}
        </g>
    ),
    JPY: (
        <g>
            <rect width='24' height='24' fill='#FFFFFF'/>
            <circle cx='12' cy='12' r='5.5' fill='#C8102E'/>
        </g>
    ),
    CHF: (
        <g>
            <rect width='24' height='24' fill='#D52B1E'/>
            <path d='M10 5h4v5h5v4h-5v5h-4v-5H5v-4h5z' fill='#FFFFFF'/>
        </g>
    ),
};

// Bars: two below, one on top (TradingView's metal logo); copper: the same as cubes.
const ingot = (x: number, y: number) => `M${x + 1.1} ${y}h5l1.1 3.6h-7.2z`;
const BARS = (
    <path d={`${ingot(4.4, 12.8)}${ingot(12.4, 12.8)}${ingot(8.4, 8.6)}`} fill='#FFFFFF'/>
);
const CUBES = (
    <g fill='#FFFFFF'>
        <rect x='9.8' y='6.6' width='4.4' height='4.4' rx='0.5'/>
        <rect x='7.3' y='11.8' width='4.4' height='4.4' rx='0.5'/>
        <rect x='12.3' y='11.8' width='4.4' height='4.4' rx='0.5'/>
    </g>
);

interface IDisc {
    color: string;
    mark: ReactNode;
}

const text = (t: string, size: number) => (
    <text x='12' y='12.4' textAnchor='middle' dominantBaseline='central' fill='#FFFFFF' fontSize={size} fontWeight='700'
          fontFamily='-apple-system, "Segoe UI", Roboto, sans-serif' letterSpacing='-0.3'>
        {t}
    </text>
);

const GOLD: IDisc = {color: '#D9A20B', mark: BARS};
const SILVER: IDisc = {color: '#A7A8B4', mark: BARS};
const COPPER: IDisc = {color: '#C0673F', mark: CUBES};

const DISCS: Record<string, IDisc> = {
    XAU_USD: GOLD, XAU_EUR: GOLD, MGC1: GOLD, GC1: GOLD,
    XAG_USD: SILVER, XAG_EUR: SILVER, SIL1: SILVER, SI1: SILVER,
    XCU_USD: COPPER, MHG1: COPPER, HG1: COPPER,
    NAS100_USD: {color: '#1A98D5', mark: text('100', 8.5)},
    SPX500_USD: {color: '#CC1F36', mark: text('500', 8.5)},
    ES1: {color: '#CC1F36', mark: text('500', 8.5)},
    US30_USD: {color: '#2E3C66', mark: text('30', 10)},
    DXY: {color: '#13906A', mark: text('$', 15)},
    BTC_USD: {color: '#F7931A', mark: text('₿', 14)},
    ETH_USD: {color: '#627EEA', mark: text('Ξ', 14)},
};

function SymbolLogo({id, size = 18, className}: {id: string; size?: number; className?: string}) {
    const uid = useId().replace(/:/g, '');
    const disc = DISCS[id];
    const [base, quote] = id.split('_');
    const pair = !disc && FLAGS[base] && FLAGS[quote];

    const svg = (body: ReactNode) => (
        <svg className={className} width={size} height={size} viewBox='0 0 24 24' aria-hidden='true' focusable='false'
             style={{flexShrink: 0}}>
            {body}
        </svg>
    );

    if (disc) {
        return svg(<><circle cx='12' cy='12' r='12' fill={disc.color}/>{disc.mark}</>);
    }
    if (pair) {
        // Quote flag behind, top right; base flag in front, bottom left, with a dark rim between them.
        const flag = (code: string, cx: number, cy: number, r: number, key: string) => (
            <g key={key}>
                <clipPath id={`${uid}${key}`}><circle cx={cx} cy={cy} r={r}/></clipPath>
                <g clipPath={`url(#${uid}${key})`}>
                    <g transform={`translate(${cx - r} ${cy - r}) scale(${(2 * r) / 24})`}>{FLAGS[code]}</g>
                </g>
            </g>
        );
        return svg(
            <>
                {flag(quote, 16.3, 7.7, 7.2, 'q')}
                <circle cx='9.2' cy='14.8' r='9.2' fill='#000000'/>
                {flag(base, 9.2, 14.8, 8.2, 'b')}
            </>,
        );
    }
    const single = FLAGS[base];
    if (single) {
        return svg(
            <>
                <clipPath id={`${uid}s`}><circle cx='12' cy='12' r='12'/></clipPath>
                <g clipPath={`url(#${uid}s)`}>{single}</g>
            </>,
        );
    }
    return svg(<><circle cx='12' cy='12' r='12' fill='#5D606B'/>{text(id.slice(0, 1), 12)}</>);
}

export default SymbolLogo;
