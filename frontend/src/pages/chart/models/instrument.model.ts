import {IInstrument} from '../chart';
import PartnerModel from './partner.model';
import SeriesRangeModel from './series-range.model';

export default class InstrumentModel implements IInstrument {
    public id: string | null = null;
    public label: string | null = null;
    public kind: string | null = null;
    public source: string | null = null;     // 'oanda' | 'binance' | 'databento'
    public live: boolean = true;             // false: history only (Databento futures)
    public tvSymbol: string | null = null;
    public isMain: boolean = false;
    public partners: PartnerModel[] = [];
    public timeframes: string[] = [];
    public series: SeriesRangeModel[] = [];

    constructor(item: any) {
        this._setId(item);
        this._setLabel(item);
        this._setKind(item);
        this.source = item?.source ?? null;
        this.live = item?.live ?? true;
        this._setTvSymbol(item);
        this._setIsMain(item);
        this._setPartners(item);
        this._setTimeframes(item);
        this._setSeries(item);
    }

    private _setId({id}: any) {
        this.id = id ?? null;
    }

    private _setLabel({label}: any) {
        this.label = label ?? null;
    }

    private _setKind({kind}: any) {
        this.kind = kind ?? null;
    }

    private _setTvSymbol({tv_symbol}: any) {
        this.tvSymbol = tv_symbol ?? null;
    }

    private _setIsMain({is_main}: any) {
        this.isMain = is_main ?? false;
    }

    private _setPartners({partners}: any) {
        this.partners = partners?.map((p: any) => new PartnerModel(p)) ?? [];
    }

    private _setTimeframes({timeframes}: any) {
        this.timeframes = timeframes ?? [];
    }

    private _setSeries({series}: any) {
        this.series = series?.map((s: any) => new SeriesRangeModel(s)) ?? [];
    }
}
