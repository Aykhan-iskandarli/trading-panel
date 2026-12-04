import {IDrawing, IDrawingOptions, IDrawingPoint, IDrawingStyle, IDrawingType, ILineStyle} from '../helpers/drawings/drawings';
import {DEFAULT_STYLE, POINTS_NEEDED} from '../helpers/drawings/tools';

const LINE_STYLES: ILineStyle[] = ['solid', 'dashed', 'dotted'];

export default class DrawingModel implements IDrawing {
    public id: string = '';
    public instrument: string = '';
    public type: IDrawingType = 'trendline';
    public points: IDrawingPoint[] = [];
    public style: IDrawingStyle = {...DEFAULT_STYLE.trendline};
    public text: string | null = null;
    public levels: number[] | null = null;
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

    private _setRest({text, levels, options, locked, hidden, created}: any) {
        this.options = options && typeof options === 'object'
            ? {timeLevels: options.timeLevels, background: options.background, angles: options.angles}
            : null;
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
        const {id, instrument, type, points, style, text, levels, options, locked, hidden, created} = this;
        return {id, instrument, type, points, style, text, levels, options, locked, hidden, created};
    }
}
