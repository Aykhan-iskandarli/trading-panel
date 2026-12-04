import {IBar} from '../chart';
import CandleModel from './candle.model';

export default class CandlesPageModel {
    public instrument: string | null = null;
    public tf: string | null = null;
    public source: string | null = null;      // "oanda:H1" | "resampled:M1"
    public hasMore: boolean = false;
    public noData: boolean = false;           // backend has nothing synced for this series (404)
    public bars: IBar[] = [];

    constructor(item: any) {
        this._setInstrument(item);
        this._setTf(item);
        this._setSource(item);
        this._setHasMore(item);
        this._setNoData(item);
        this._setBars(item);
    }

    private _setInstrument({instrument}: any) {
        this.instrument = instrument ?? null;
    }

    private _setTf({tf}: any) {
        this.tf = tf ?? null;
    }

    private _setSource({source}: any) {
        this.source = source ?? null;
    }

    private _setHasMore({has_more}: any) {
        this.hasMore = has_more ?? false;
    }

    private _setNoData({noData}: any) {
        this.noData = noData ?? false;
    }

    private _setBars({bars}: any) {
        this.bars = bars
            ?.map((b: any) => new CandleModel(b).toBar())
            .filter((b: IBar | null): b is IBar => b !== null) ?? [];
    }
}
