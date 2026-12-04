import IndicatorObjectModel from './indicator-object.model';

export default class IndicatorsResultModel {
    public instrument: string | null = null;
    public tf: string | null = null;
    public objects: IndicatorObjectModel[] = [];

    constructor(item: any) {
        this._setInstrument(item);
        this._setTf(item);
        this._setObjects(item);
    }

    private _setInstrument({instrument}: any) {
        this.instrument = instrument ?? null;
    }

    private _setTf({tf}: any) {
        this.tf = tf ?? null;
    }

    private _setObjects({objects}: any) {
        this.objects = objects?.map((o: any) => new IndicatorObjectModel(o)) ?? [];
    }
}
