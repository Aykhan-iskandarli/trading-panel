import SvgIconComponent from './svg-icon';
import {IIcon} from './icon';

export type IDrawingIconName =
    | 'cursor' | 'trendline' | 'ray' | 'extended' | 'hline' | 'hray' | 'vline'
    | 'fib' | 'long' | 'short' | 'gann' | 'rect' | 'abc' | 'text'
    | 'magnet' | 'eye' | 'eye-off' | 'trash' | 'settings' | 'lock' | 'unlock' | 'undo';

const dot = (cx: number, cy: number) => <circle cx={cx} cy={cy} r={1.8} fill='currentColor'/>;

// One stroke icon per drawing tool / drawing action, drawn on the shared 24x24 frame.
function DrawingToolIcon({name, ...props}: IIcon & {name: IDrawingIconName}) {
    const body = (() => {
        switch (name) {
            case 'cursor':
                return <path d='M6 3l12 9-5.5 1.2L15 20l-2.6 1.2-2.6-6.6L6 18z'/>;
            case 'trendline':
                return <>{dot(5, 18)}{dot(19, 6)}<path d='M6.5 16.7L17.5 7.3'/></>;
            case 'ray':
                return <>{dot(5, 18)}{dot(12, 12)}<path d='M5 18L21 4.5'/></>;
            case 'extended':
                return <>{dot(9, 15)}{dot(15, 9)}<path d='M2 22L22 2'/></>;
            case 'hline':
                return <>{dot(12, 12)}<path d='M2 12h20'/></>;
            case 'hray':
                return <>{dot(6, 12)}<path d='M6 12h16'/></>;
            case 'vline':
                return <>{dot(12, 12)}<path d='M12 2v20'/></>;
            case 'fib':
                return <><path d='M3 4h18M3 9h18M3 14h18M3 20h18'/><path d='M5 20L19 4' strokeDasharray='2 2.5'/></>;
            case 'long':
                return <><rect x={4} y={4} width={16} height={8} rx={1}/><path d='M4 16h16M4 20h16' opacity={0.55}/><path d='M12 10V6m-2 2l2-2 2 2'/></>;
            case 'short':
                return <><rect x={4} y={12} width={16} height={8} rx={1}/><path d='M4 4h16M4 8h16' opacity={0.55}/><path d='M12 14v4m-2-2l2 2 2-2'/></>;
            case 'gann':
                return <><rect x={3} y={3} width={18} height={18} rx={1}/><path d='M3 9h18M3 15h18M9 3v18M15 3v18' opacity={0.6}/><path d='M3 21L21 3'/></>;
            case 'rect':
                return <><rect x={4} y={6} width={16} height={12} rx={1}/>{dot(4, 6)}{dot(20, 18)}</>;
            case 'abc':
                return <path d='M3 6l6 11 4-6 8 9'/>;
            case 'text':
                return <path d='M5 6V4h14v2M12 4v16M9 20h6'/>;
            case 'magnet':
                return <path d='M6 3v8a6 6 0 0 0 12 0V3h-4v8a2 2 0 0 1-4 0V3zM6 7h4M14 7h4'/>;
            case 'eye':
                return <><path d='M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'/><circle cx={12} cy={12} r={3}/></>;
            case 'eye-off':
                return <><path d='M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'/><circle cx={12} cy={12} r={3}/><path d='M3 3l18 18'/></>;
            case 'trash':
                return <path d='M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'/>;
            case 'settings':
                return <><circle cx={12} cy={12} r={3}/><path d='M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1'/></>;
            case 'lock':
                return <><rect x={5} y={11} width={14} height={10} rx={2}/><path d='M8 11V7a4 4 0 0 1 8 0v4'/></>;
            case 'unlock':
                return <><rect x={5} y={11} width={14} height={10} rx={2}/><path d='M8 11V7a4 4 0 0 1 7.5-2'/></>;
            case 'undo':
                return <path d='M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3'/>;
            default:
                return null;
        }
    })();
    return <SvgIconComponent {...props}>{body}</SvgIconComponent>;
}

export default DrawingToolIcon;
