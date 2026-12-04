import {ISeriesRange} from '../chart';

export default class SeriesRangeModel implements ISeriesRange {
    public tf: string | null = null;
    public bars: number | null = null;
    public first: number | null = null;
    public last: number | null = null;

    constructor(item: any) {
        this._setTf(item);
        this._setBars(item);
        this._setFirst(item);
        this._setLast(item);
    }

    private _setTf({tf}: any) {
        this.tf = tf ?? null;
    }

    private _setBars({bars}: any) {
        this.bars = bars ?? null;
    }

    private _setFirst({first}: any) {
        this.first = first ?? null;
    }

    private _setLast({last}: any) {
        this.last = last ?? null;
    }
}
