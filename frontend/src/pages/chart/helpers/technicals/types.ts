import {ISeriesValues} from './math';
import {IBar} from '../../chart';

export type IInputValue = number | string;

export interface IInputDef {
    key: string;
    label: string;
    type: 'int' | 'float' | 'source' | 'select' | 'symbol' | 'bool';
    default: IInputValue;
    options?: string[];
    min?: number;
    step?: number;
}

export type IPlotKind = 'line' | 'histogram' | 'dots' | 'step' | 'profile';   // profile: a colour of the volume profile

export interface IPlotDef {
    key: string;
    label: string;
    color: string;
    kind: IPlotKind;
    width?: number;
}

export interface ILevelDef {
    value: number;
    color: string;
    label: string;
}

// A coloured area between two plots (plot keys) or two levels (numbers), as TradingView's "Background".
export interface IFillDef {
    key: string;
    label: string;
    from: string | number;
    to: string | number;
    color: string;
    colorBelow?: string;   // where "from" is under "to" (Ichimoku's red cloud)
}

// Boxes, lines and labels on the candles (structure, order blocks, sessions ...), by bar index;
// an end index of null runs to the right edge.
export type ITechShape =
    | {kind: 'box'; i1: number; i2: number | null; top: number; bottom: number; fill: string; border?: string; text?: string; textColor?: string}
    | {kind: 'line'; i1: number; p1: number; i2: number | null; p2: number; color: string; width?: number; dashed?: boolean; text?: string}
    | {kind: 'label'; i: number; price: number; text: string; color: string; below: boolean;
       bubble?: boolean; textColor?: string; size?: string};   // bubble: TradingView's label box (color fills it)

export interface IComputed {
    values: Record<string, ISeriesValues>;
    colors?: Record<string, (string | null)[]>;   // per-bar colours (volume, MACD histogram, ...)
    shapes?: ITechShape[];
}

export type IPlacement = 'overlay' | 'pane' | 'volume';

export interface ITechnicalDef {
    id: string;
    name: string;           // as in TradingView's list
    short: string;          // the legend title
    placement: IPlacement;
    precision?: number;     // pane values: decimals (overlays use the symbol's)
    inputs: IInputDef[];
    plots: IPlotDef[];
    levels?: ILevelDef[];
    fills?: IFillDef[];
    profile?: boolean;
    marks?: boolean;        // an overlay with plots that also draws labels (Buy / Sell signals)
    author?: string;        // shown in the Indicators window (own versions of popular community ideas)      // Visible Range Volume Profile: drawn from the bars on screen
    // other: closes of the "Symbol" input's instrument at each bar (indicators that compare two symbols)
    compute: (bars: IBar[], inp: Record<string, IInputValue>, other?: (number | null)[]) => IComputed;
}
