import {ReactNode} from 'react';
import {IIcon} from './icon';

export type IDrawingIconName =
    | 'cursor' | 'trendline' | 'ray' | 'extended' | 'hline' | 'hray' | 'vline'
    | 'fib' | 'long' | 'short' | 'gann' | 'rect' | 'abc' | 'text'
    | 'infoline' | 'trendangle' | 'crossline' | 'channel' | 'fibext' | 'pricerange' | 'daterange' | 'datepricerange'
    | 'circle' | 'triangle' | 'arrow' | 'callout' | 'pricelabel' | 'arrowup' | 'arrowdown'
    | 'magnet' | 'eye' | 'eye-off' | 'trash' | 'settings' | 'lock' | 'unlock' | 'undo'
    | 'cross' | 'dot' | 'arrowcursor' | 'eraser' | 'xabcd' | 'abcd' | 'trianglepattern' | 'headshoulders' | 'elliott'
    | 'brush' | 'highlighter' | 'emoji' | 'measure' | 'zoom' | 'stay' | 'star'
    | 'flattop' | 'disjoint' | 'pitchfork' | 'schiff' | 'modschiff' | 'insidepitchfork' | 'fibchannel' | 'fibtimezone' | 'fibfan' | 'fibtime' | 'fibcircles' | 'fibspiral' | 'fibarcs' | 'fibwedge' | 'pitchfan' | 'gannsquarefixed' | 'gannsquare' | 'gannfan' | 'cypher' | 'threedrives' | 'elliotttriangle' | 'elliottdouble' | 'elliotttriple' | 'cycliclines' | 'timecycles' | 'sineline' | 'forecast' | 'sector' | 'arrowmarker' | 'rotatedrect' | 'ellipse' | 'arc' | 'curve' | 'doublecurve' | 'note' | 'pricenote' | 'pin' | 'comment' | 'signpost' | 'flagmark';

type P = [number, number];

// A small hollow anchor point, as on TradingView's line tools.
const ring = ([cx, cy]: P, r = 2) => <circle cx={cx} cy={cy} r={r}/>;

// Straight segments between points, stopping at the rim of each point's ring.
const link = (points: P[], r = 2) => {
    const parts: string[] = [];
    for (let i = 1; i < points.length; i++) {
        const [x1, y1] = points[i - 1];
        const [x2, y2] = points[i];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const dx = ((x2 - x1) / len) * r;
        const dy = ((y2 - y1) / len) * r;
        parts.push(`M${(x1 + dx).toFixed(2)} ${(y1 + dy).toFixed(2)}L${(x2 - dx).toFixed(2)} ${(y2 - dy).toFixed(2)}`);
    }
    return <path d={parts.join('')}/>;
};

// Points joined by lines, each with its ring.
const chain = (points: P[], r = 2) => <>{link(points, r)}{points.map((p) => <circle key={p.join()} cx={p[0]} cy={p[1]} r={r}/>)}</>;

// A tiny wave label over a pattern icon (Elliott's 1 5, A C, ...), like TradingView's.
const label = (x: number, y: number, t: string) => (
    <text x={x} y={y} fontSize={6} fontFamily='inherit' fontWeight={600} textAnchor='middle' fill='currentColor' stroke='none'>{t}</text>
);

// Every tool icon is drawn on a 28px grid: straight lines sit on half pixels, so a 1px stroke
// at 28px stays sharp (TradingView's icons are 28x28 with hairline strokes).
// zoom > 1 draws the glyph larger in the same box (TradingView's toolbar glyphs nearly fill their 28px),
// with the stroke divided back so it stays the same width on screen.
function DrawingToolIcon({name, size = 20, className, stroke = 1.6, zoom = 1}: IIcon & {name: IDrawingIconName; zoom?: number}) {
    const body: ReactNode = (() => {
        switch (name) {
            case 'cursor':
            case 'arrowcursor':
                return <path d='M9.5 5.5v16l4-3.8 3 6.3 2.2-1-3-6.3h5.6z'/>;
            case 'cross':
                return <path d='M14.5 5v7M14.5 17v7M5 14.5h7M17 14.5h7'/>;
            case 'dot':
                return <circle cx={14.5} cy={14.5} r={2.5} fill='currentColor' stroke='none'/>;
            case 'eraser':
                return <path d='M16.5 5.5l6 6-10 10h-5l-3-3zM11 11l6 6M13.5 22.5h9'/>;
            case 'trendline':
                return chain([[7.5, 20.5], [20.5, 7.5]]);
            case 'ray':
                return <>{chain([[7.5, 20.5], [13.5, 14.5]])}{link([[13.5, 14.5], [24.5, 3.5]])}</>;
            case 'extended':
                return <>{chain([[11.5, 16.5], [16.5, 11.5]])}{link([[3.5, 24.5], [11.5, 16.5]])}{link([[16.5, 11.5], [24.5, 3.5]])}</>;
            case 'infoline':
                return <>{chain([[6.5, 18.5], [16.5, 8.5]])}<path d='M17.5 17.5h6v5h-6z'/></>;
            case 'trendangle':
                return <>{ring([6.5, 20.5])}<path d='M8.5 20.5H24'/>{link([[6.5, 20.5], [21.5, 7.5]])}<path d='M15.5 20.5a9 9 0 0 0-2-5.6'/></>;
            case 'hline':
                return <>{ring([14.5, 14.5])}<path d='M4 14.5h8.5M16.5 14.5H25'/></>;
            case 'hray':
                return <>{ring([7.5, 14.5])}<path d='M9.5 14.5H25'/></>;
            case 'vline':
                return <>{ring([14.5, 14.5])}<path d='M14.5 4v8.5M14.5 16.5V25'/></>;
            case 'crossline':
                return <>{ring([14.5, 14.5])}<path d='M4 14.5h8.5M16.5 14.5H25M14.5 4v8.5M14.5 16.5V25'/></>;
            case 'channel':
                return <>{chain([[5.5, 15.5], [19.5, 5.5]])}{chain([[8.5, 22.5], [22.5, 12.5]])}</>;
            case 'fib':
                return <>{ring([22.5, 6.5])}<path d='M3.5 6.5h17M3.5 11.5H25M3.5 16.5H25M8.5 21.5H25'/>{ring([6.5, 21.5])}</>;
            case 'fibext':
                return <>{chain([[5.5, 21.5], [9.5, 12.5], [13.5, 17.5]], 1.5)}<path d='M16 6.5h8M16 11.5h8M16 16.5h8M16 21.5h8'/></>;
            case 'gann':
                return <><path d='M5.5 5.5h17v17h-17zM5.5 22.5l17-17'/><path d='M5.5 11.5h17M5.5 16.5h17' opacity={0.55}/></>;
            case 'xabcd':
                return <>{chain([[4.5, 21.5], [9.5, 7.5], [13.5, 15.5], [18.5, 6.5], [23.5, 20.5]])}{link([[4.5, 21.5], [13.5, 15.5], [23.5, 20.5]])}</>;
            case 'abcd':
                return <>{chain([[5.5, 21.5], [10.5, 8.5], [16.5, 16.5], [22.5, 5.5]])}</>;
            case 'trianglepattern':
                return <>{chain([[5.5, 6.5], [10.5, 20.5], [15.5, 9.5], [19.5, 17.5], [23.5, 12.5]], 1.7)}<path d='M7.4 7.3L23 12.2M12.4 20L19 18' /></>;
            case 'headshoulders':
                return <>{chain([[3.5, 21.5], [7.5, 12.5], [10.5, 17.5], [14.5, 6.5], [18.5, 17.5], [21.5, 12.5], [25, 21.5]], 1.7)}{link([[10.5, 17.5], [18.5, 17.5]], 1.7)}</>;
            case 'elliott':
                return <>{chain([[4.5, 22.5], [9, 16.5], [12, 19.5], [17.5, 10.5], [20.5, 14.5], [24.5, 9.5]], 1.5)}{label(7.5, 6.3, '1')}{label(20.5, 4.5, '5')}</>;
            case 'abc':
                return <>{chain([[5.5, 10.5], [11.5, 21.5], [17, 15.5], [23.5, 23]], 1.6)}{label(9.5, 6.3, 'A')}{label(19.5, 6.3, 'C')}</>;
            case 'long':
                return <>{ring([7.2, 8])}<path d='M9.2 8H21.2M6 16.8h16.2M9.2 20H21.2'/>{ring([7.2, 20])}{label(14.4, 14.4, 'L')}</>;
            case 'short':
                return <>{ring([7.2, 8])}<path d='M9.2 8H21.2M6 11.2h16.2M9.2 20H21.2'/>{ring([7.2, 20])}{label(14.4, 17.6, 'S')}</>;
            case 'pricerange':
                return <path d='M6 5.5h16M6 22.5h16M14.5 8v13M11.5 10.5l3-3 3 3'/>;
            case 'daterange':
                return <path d='M5.5 6v16M22.5 6v16M8 14.5h13M18 11.5l3 3-3 3'/>;
            case 'datepricerange':
                return <><path d='M5.5 5.5h17v17h-17z' opacity={0.55}/><path d='M14.5 8v13M8 14.5h13M11.5 10.5l3-3 3 3M18 11.5l3 3-3 3'/></>;
            case 'brush':
                // Traced from TradingView's 28px brush, pixel by pixel, then scaled by 0.8 (the toolbar draws at zoom 1.25).
                return <><path d='M3 20.8L9.2 12.8H13.6C16 14.4 16.8 18 12 20.8Z'/><path d='M16 7.6C14.8 9.6 15.2 12 17.6 12.8L23.2 7.6'/></>;
            case 'highlighter':
                return <><path d='M5.5 22.5h4l1.5-1.5-2.5-2.5-3 3z'/><path d='M8.5 18.5l2.5-5.5 4 4-5.5 2.5M11 13l7-7.5 4.5 4.5-7.5 7'/></>;
            case 'arrow':
                return <path d='M5.5 22.5L21 7M14 6.5h7.5V14'/>;
            case 'arrowup':
                return <path d='M14.5 4.5l7.5 8h-4.5v10h-6v-10H7z'/>;
            case 'arrowdown':
                return <path d='M14.5 23.5l7.5-8h-4.5v-10h-6v10H7z'/>;
            case 'rect':
                return <><path d='M7.5 7.5h13v13h-13z'/><path d='M5.5 5.5h3v3h-3zM19.5 19.5h3v3h-3z'/></>;
            case 'circle':
                return <><circle cx={14.5} cy={14.5} r={8.5}/><circle cx={14.5} cy={14.5} r={1.2} fill='currentColor' stroke='none'/></>;
            case 'triangle':
                return <path d='M14.5 5.5l8.5 16h-17z'/>;
            case 'text':
                return <path d='M7.5 9V6.5h14V9M14.5 6.5v15M11.5 21.5h6'/>;
            case 'callout':
                return <path d='M5.5 6.5h17v11h-9l-5 4.5v-4.5h-3z'/>;
            case 'pricelabel':
                return <path d='M4.5 14.5l5-6h14v12h-14z'/>;
            case 'emoji':
                return <>
                    <circle cx={14} cy={14} r={10.5}/>
                    <circle cx={11} cy={11.5} r={1.1} fill='currentColor' stroke='none'/>
                    <circle cx={17} cy={11.5} r={1.1} fill='currentColor' stroke='none'/>
                    <path d='M10.5 16.5c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2'/>
                </>;
            case 'measure':
                return <path d='M4.5 18.5l14-14 5 5-14 14zM8 15l2 2M11 12l2.5 2.5M14 9l2 2M17 6l2.5 2.5'/>;
            case 'zoom':
                return <><circle cx={12.5} cy={12.5} r={7}/><path d='M17.5 17.5l6 6M12.5 9.5v6M9.5 12.5h6'/></>;
            case 'magnet':
                return <path d='M6.5 22.5v-10a8 8 0 0 1 16 0v10h-4v-10a4 4 0 0 0-8 0v10zM6.5 18.5h4M18.5 18.5h4'/>;
            case 'stay':
                return <path d='M5.5 22.5l1-4.5 11-11 3.5 3.5-11 11zM15.5 9l3.5 3.5M17.5 19.5h6v4h-6zM19 19.5V18a1.5 1.5 0 0 1 3 0v1.5'/>;
            case 'lock':
                return <path d='M8.5 13.5h12v9h-12zM11 13.5V10a3.5 3.5 0 0 1 7 0v3.5M14.5 17v2'/>;
            case 'unlock':
                return <path d='M8.5 13.5h12v9h-12zM11 13.5V10a3.5 3.5 0 0 1 6.8-1.2M14.5 17v2'/>;
            case 'eye':
                return <><path d='M4 14.5s4-7 10.5-7 10.5 7 10.5 7-4 7-10.5 7S4 14.5 4 14.5z'/><circle cx={14.5} cy={14.5} r={3}/></>;
            case 'eye-off':
                return <><path d='M4 14.5s4-7 10.5-7 10.5 7 10.5 7-4 7-10.5 7S4 14.5 4 14.5z'/><circle cx={14.5} cy={14.5} r={3}/>
                    <path d='M5.5 5.5l18 18'/></>;
            case 'trash':
                return <path d='M6 8.5h17M11.5 8.5V6h6v2.5M8 8.5l1.2 14h10.6l1.2-14M12.5 12v7M16.5 12v7'/>;
            case 'settings':
                return <><path d='M14.00 6.40L15.95 4.19L17.83 4.76L18.22 7.68L19.37 8.63L22.31 8.44L23.24 10.17L21.45 12.52L21.60 14.00L23.81 15.95L23.24 17.83L20.32 18.22L19.37 19.37L19.56 22.31L17.83 23.24L15.48 21.45L14.00 21.60L12.05 23.81L10.17 23.24L9.78 20.32L8.63 19.37L5.69 19.56L4.76 17.83L6.55 15.48L6.40 14.00L4.19 12.05L4.76 10.17L7.68 9.78L8.63 8.63L8.44 5.69L10.17 4.76L12.52 6.55z'/><circle cx={14} cy={14} r={3.5}/></>;
            case 'star':
                return <path d='M14 3.5l3.1 6.5 7.1 1-5.1 5 1.2 7.1L14 19.8l-6.3 3.3 1.2-7.1-5.1-5 7.1-1z'/>;
            case 'flattop':
                return <>{chain([[5.5, 16.5], [22.5, 8.5]])}<path d='M5.5 21.5h17'/></>;
            case 'disjoint':
                return <>{chain([[5.5, 12.5], [22.5, 5.5]])}{chain([[5.5, 16.5], [22.5, 22.5]])}</>;
            case 'pitchfork':
                return <>{chain([[5.5, 17.5], [12.5, 8.5], [12.5, 22.5]], 1.5)}<path d='M14 8.5h10M14 22.5h10M7 17.5h17'/></>;
            case 'schiff':
                return <>{chain([[5.5, 22.5], [12.5, 7.5], [12.5, 21.5]], 1.5)}<path d='M14 7.5h10M14 21.5h10M8 14.5h16' />
                    <path d='M5.5 14.5h1' opacity={0.55}/></>;
            case 'modschiff':
                return <>{chain([[4.5, 21.5], [12.5, 7.5], [12.5, 21.5]], 1.5)}<path d='M14 7.5h10M14 21.5h10M8.5 14.5H24'/></>;
            case 'insidepitchfork':
                return <>{chain([[5.5, 14.5], [12.5, 6.5], [12.5, 22.5]], 1.5)}<path d='M14 6.5h10M14 22.5h10M7 14.5h17'/>
                    <path d='M14 10.5h10M14 18.5h10' opacity={0.55}/></>;
            case 'fibchannel':
                return <>{chain([[4.5, 13.5], [16.5, 5.5]], 1.5)}<path d='M4.5 18.5l18-12M4.5 23.5l19-12.5' />
                    <path d='M8.5 22.5l15-10' opacity={0.55}/></>;
            case 'fibtimezone':
                return <>{chain([[4.5, 22.5], [8.5, 22.5]], 1.5)}<path d='M4.5 4.5v15M8.5 4.5v15M12.5 4.5v19M17.5 4.5v19M24.5 4.5v19'/></>;
            case 'fibfan':
                return <>{ring([5.5, 22.5])}<path d='M6.7 21.3L23.5 4.5M7 21L24 11M7.2 21.5H24M6.7 21.2L15 4.5'/></>;
            case 'fibtime':
                return <>{chain([[4.5, 21.5], [9.5, 9.5], [13.5, 15.5]], 1.5)}<path d='M16.5 4.5v19M20.5 4.5v19M24.5 4.5v19'/></>;
            case 'fibcircles':
                return <><circle cx={14.5} cy={14.5} r={9.5}/><circle cx={14.5} cy={14.5} r={6}/><circle cx={14.5} cy={14.5} r={2.5}/></>;
            case 'fibspiral':
                return <path d='M14.5 14.5a2 2 0 0 1 2 2 3.5 3.5 0 0 1-3.5 3.5 5.5 5.5 0 0 1-5.5-5.5 8.5 8.5 0 0 1 8.5-8.5 9 9 0 0 1 8.5 9'/>;
            case 'fibarcs':
                return <>{chain([[5.5, 22.5], [13.5, 12.5]], 1.5)}<path d='M5.5 8.5a14 14 0 0 1 14 14M5.5 13.5a9 9 0 0 1 9 9M5.5 4.5a18 18 0 0 1 18 18'/></>;
            case 'fibwedge':
                return <>{ring([5.5, 22.5])}<path d='M6.8 21.4L22.5 6.5M7.2 22.5h16M13 22.5a8 8 0 0 0-2.4-5.6M18.5 22.5a13 13 0 0 0-3.9-9.3'/></>;
            case 'pitchfan':
                return <>{chain([[5.5, 21.5], [22.5, 5.5]], 1.5)}<path d='M6.5 20.5L23 11M6.8 21.3H23M22.5 7v14' /></>;
            case 'gannsquarefixed':
                return <><path d='M5.5 5.5h17v17h-17zM5.5 22.5l17-17M5.5 5.5l17 17'/><path d='M5.5 14h17M14 5.5v17' opacity={0.55}/></>;
            case 'gannsquare':
                return <><path d='M5.5 5.5h17v17h-17zM5.5 22.5l17-17'/><path d='M5.5 14.5a8.5 8.5 0 0 1 8.5 8' opacity={0.55}/>
                    <path d='M5.5 10.5h17M5.5 17.5h17' opacity={0.55}/></>;
            case 'gannfan':
                return <>{ring([5.5, 22.5])}<path d='M6.7 21.3L23.5 4.5M7 21.2l17-8.7M7.2 22L24 18M6.7 21.1L12 4.5M6.6 21L17.5 4.5'/></>;
            case 'cypher':
                return <>{chain([[4.5, 21.5], [9.5, 9.5], [14.5, 15.5], [19.5, 7.5], [23.5, 20.5]])}{link([[4.5, 21.5], [14.5, 15.5], [23.5, 20.5]])}{label(17.5, 4.6, 'C')}</>;
            case 'threedrives':
                return <>{chain([[3.5, 21.5], [7.5, 15.5], [10.5, 19.5], [14.5, 11.5], [17.5, 15.5], [21.5, 6.5], [24.8, 10.5]], 1.6)}</>;
            case 'elliotttriangle':
                return <>{chain([[4.5, 11.5], [8.5, 22.5], [12.5, 13.5], [16.5, 20.5], [20.5, 15.5], [24, 19]], 1.5)}{label(7.5, 6.3, 'A')}{label(20.5, 6.3, 'E')}</>;
            case 'elliottdouble':
                return <>{chain([[5.5, 10.5], [12, 21.5], [17, 15.5], [23.5, 23]], 1.6)}{label(9.5, 6.3, 'W')}{label(19.5, 6.3, 'Y')}</>;
            case 'elliotttriple':
                return <>{chain([[3.5, 10.5], [8, 17.5], [11.5, 14.5], [16, 21], [19.5, 18], [24.5, 23.5]], 1.5)}{label(9.5, 6.3, 'W')}{label(19.5, 6.3, 'Z')}</>;
            case 'cycliclines':
                return <>{chain([[5.5, 22.5], [10.5, 22.5]], 1.5)}<path d='M5.5 4.5v16M10.5 4.5v16M15.5 4.5v19M20.5 4.5v19M25 4.5v19'/></>;
            case 'timecycles':
                return <><path d='M3.5 20.5a5 5 0 0 1 10 0M13.5 20.5a5 5 0 0 1 10 0M3.5 20.5H25'/><path d='M8.5 15.5v5M18.5 15.5v5' opacity={0.55}/></>;
            case 'sineline':
                return <path d='M3.5 14.5c2.5-9 5.5-9 8 0s5.5 9 8 0 3-5 5-5'/>;
            case 'forecast':
                return <><circle cx={5.5} cy={20.5} r={2} fill='currentColor' stroke='none'/>
                    <path d='M7.5 19l14-11M16.5 7.5h5.5v5.5' strokeDasharray='2 2'/><path d='M16.5 7.5h5.5v5.5'/></>;
            case 'sector':
                return <path d='M5.5 21.5L20.5 8a17 17 0 0 1 3 13.5z'/>;
            case 'arrowmarker':
                return <path d='M5 19.2l10.7-10.7-2.1-2.1h8.8v8.8l-2.1-2.1L9.6 23.8z'/>;
            case 'rotatedrect':
                return <path d='M10.5 4l14 7-6 13-14-7z'/>;
            case 'ellipse':
                return <ellipse cx={14.5} cy={14.5} rx={10.5} ry={6.5}/>;
            case 'arc':
                return <>{ring([4.5, 20.5])}{ring([24.5, 20.5])}<path d='M5.5 18.7C9 9 20 9 23.5 18.7'/></>;
            case 'curve':
                return <>{ring([4.5, 21.5])}{ring([24.5, 8.5])}<path d='M5.5 20c4-12 11-1 17.5-10.5'/></>;
            case 'doublecurve':
                return <>{ring([4.5, 21.5])}{ring([24.5, 7.5])}<path d='M5.7 20.4c3-10 6-10 8.8-6s5.8 4 8.8-5.6'/></>;
            case 'note':
                return <><path d='M6.5 5.5h16v12h-5l-3 4-3-4h-5z'/><path d='M10.5 9.5h8M10.5 13.5h5'/></>;
            case 'pricenote':
                return <><circle cx={6.5} cy={21.5} r={2}/><path d='M8 20l6-6'/><path d='M14.5 9.5h10v6h-10z'/></>;
            case 'pin':
                return <><circle cx={14.5} cy={10.5} r={5.5}/><circle cx={14.5} cy={10.5} r={1.5}/><path d='M14.5 16v8'/></>;
            case 'comment':
                return <path d='M5.5 6.5h18v12h-11l-5 4v-4h-2z'/>;
            case 'signpost':
                return <><path d='M14.5 11.5v13M6.5 4.5h16v7h-16z'/><circle cx={14.5} cy={24} r={0.8} fill='currentColor'/></>;
            case 'flagmark':
                return <path d='M8.5 24.5v-20M8.5 5.5h13l-3 4.5 3 4.5h-13'/>;
            case 'undo':
                return <path d='M11 16.5l-5-5 5-5M6 11.5h12a5.5 5.5 0 0 1 0 11h-4'/>;
            default:
                return null;
        }
    })();
    const side = 28 / zoom;
    const from = (28 - side) / 2;
    const box = `${from} ${from} ${side} ${side}`;
    return (
        <svg className={className} width={size} height={size} viewBox={box} fill='none' stroke='currentColor'
             strokeWidth={stroke / zoom} strokeLinecap='round' strokeLinejoin='round' aria-hidden='true' focusable='false'>
            {body}
        </svg>
    );
}

export default DrawingToolIcon;
