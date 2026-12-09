import {IDrawing, IDrawingOptions, IDrawingPoint, IDrawingStyle, IDrawingType, ILevelStyle, ILineStyle} from '../helpers/drawings/drawings';
import {DEFAULT_STYLE, POINTS_NEEDED} from '../helpers/drawings/tools';

const LINE_STYLES: ILineStyle[] = ['solid', 'dashed', 'dotted'];

// Every known setting with its type; anything else from the server is left out.
const OPTION_KINDS: Record<keyof IDrawingOptions, 'boolean' | 'number' | 'string'> = {
    timeLevels: 'boolean', background: 'boolean', angles: 'boolean',
    extendLeft: 'boolean', extendRight: 'boolean', stats: 'boolean', priceLabel: 'boolean',
    reverse: 'boolean', showPrices: 'boolean', showLevels: 'boolean', labelsRight: 'boolean', trendLine: 'boolean',
    bgOpacity: 'number',
    textColor: 'string', fontSize: 'number', bold: 'boolean', italic: 'boolean', textBg: 'string',
    account: 'number', risk: 'number', riskInCash: 'boolean', lotSize: 'number', compact: 'boolean',
    profitColor: 'string', stopColor: 'string',
    visMinutes: 'boolean', visHours: 'boolean', visDays: 'boolean', visWeeks: 'boolean',
};

const parseOptions = (options: any): IDrawingOptions | null => {
    if (!options || typeof options !== 'object') {
        return null;
    }
    const out: Record<string, unknown> = {};
    for (const [key, kind] of Object.entries(OPTION_KINDS)) {
        if (typeof options[key] === kind) {
            out[key] = options[key];
        }
    }
    return Object.keys(out).length ? out as IDrawingOptions : null;
};

const parseLevelStyles = (levelStyles: any): ILevelStyle[] | null => {
    if (!Array.isArray(levelStyles)) {
        return null;
    }
    const out = levelStyles
        .filter((l: any) => typeof l?.value === 'number' && typeof l?.color === 'string')
        .map((l: any) => ({value: l.value, color: l.color, visible: l.visible ?? true}));
    return out.length ? out : null;
};

export default class DrawingModel implements IDrawing {
    public id: string = '';
    public instrument: string = '';
    public type: IDrawingType = 'trendline';
    public points: IDrawingPoint[] = [];
    public style: IDrawingStyle = {...DEFAULT_STYLE.trendline};
    public text: string | null = null;
    public levels: number[] | null = null;
    public levelStyles: ILevelStyle[] | null = null;
    public options: IDrawingOptions | null = null;
    public locked: boolean = false;
    public hidden: boolean = false;
    public created: number = 0;

    constructor(item: any) {
        this._setId(item);
        this._setType(item);
        this._setPoints(item);
        this._setStyle(item);
        this._setRest(item);
    }

    private _setId({id, instrument}: any) {
        this.id = id ?? '';
        this.instrument = instrument ?? '';
    }

    private _setType({type}: any) {
        this.type = type in POINTS_NEEDED ? type : 'trendline';
    }

    private _setPoints({points}: any) {
        this.points = (points ?? [])
            .filter((p: any) => typeof p?.time === 'number' && typeof p?.price === 'number')
            .map((p: any) => ({time: p.time, price: p.price}));
    }

    private _setStyle({style}: any) {
        const base = DEFAULT_STYLE[this.type];
        this.style = {
            color: style?.color ?? base.color,
            width: style?.width ?? base.width,
            line: LINE_STYLES.includes(style?.line) ? style.line : base.line,
            fill: style?.fill ?? base.fill,
        };
    }

    private _setRest({text, levels, levelStyles, options, locked, hidden, created}: any) {
        this.options = parseOptions(options);
        this.levelStyles = parseLevelStyles(levelStyles);
        this.text = text ?? null;
        this.levels = Array.isArray(levels) ? levels.filter((l: unknown) => typeof l === 'number') : null;
        this.locked = !!locked;
        this.hidden = !!hidden;
        this.created = created ?? 0;
    }

    // A row with too few points cannot be drawn (long / short keep 4 points once placed).
    public isValid(): boolean {
        const needed = this.type === 'long' || this.type === 'short' ? 4 : POINTS_NEEDED[this.type];
        return !!this.id && this.points.length >= needed;
    }

    public toDrawing(): IDrawing {
        const {id, instrument, type, points, style, text, levels, levelStyles, options, locked, hidden, created} = this;
        return {id, instrument, type, points, style, text, levels, levelStyles, options, locked, hidden, created};
    }
}
