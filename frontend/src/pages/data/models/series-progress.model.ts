import {ISeriesProgress, ISeriesStatus} from '../data';

export default class SeriesProgressModel implements ISeriesProgress {
    public instrument: string | null = null;
    public tf: string | null = null;
    public status: ISeriesStatus | null = null;
    public written: number = 0;
    public current: number | null = null;
    public error: string | null = null;

    constructor(item: any) {
        this._setInstrument(item);
        this._setTf(item);
        this._setStatus(item);
        this._setWritten(item);
        this._setCurrent(item);
        this._setError(item);
    }

    private _setInstrument({instrument}: any) {
        this.instrument = instrument ?? null;
    }

    private _setTf({tf}: any) {
        this.tf = tf ?? null;
    }

    private _setStatus({status}: any) {
        this.status = status ?? null;
    }

    private _setWritten({written}: any) {
        this.written = written ?? 0;
    }

    private _setCurrent({current}: any) {
        this.current = current ?? null;
    }

    private _setError({error}: any) {
        this.error = error ?? null;
    }
}
