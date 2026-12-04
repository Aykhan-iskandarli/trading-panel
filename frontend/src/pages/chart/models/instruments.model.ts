import InstrumentModel from './instrument.model';

export default class InstrumentsModel {
    public timeframes: string[] = [];
    public instruments: InstrumentModel[] = [];

    constructor(item: any) {
        this._setTimeframes(item);
        this._setInstruments(item);
    }

    private _setTimeframes({timeframes}: any) {
        this.timeframes = timeframes ?? [];
    }

    private _setInstruments({instruments}: any) {
        this.instruments = instruments?.map((i: any) => new InstrumentModel(i)) ?? [];
    }
}
