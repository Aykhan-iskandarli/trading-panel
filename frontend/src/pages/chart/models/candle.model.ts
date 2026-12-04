import {IBar} from '../chart';

export default class CandleModel {
    public time: number | null = null;
    public open: number | null = null;
    public high: number | null = null;
    public low: number | null = null;
    public close: number | null = null;
    public volume: number | null = null;
    public complete: boolean = false;

    constructor(item: any) {
        this._setTime(item);
        this._setOpen(item);
        this._setHigh(item);
        this._setLow(item);
        this._setClose(item);
        this._setVolume(item);
        this._setComplete(item);
    }

    private _setTime({time}: any) {
        this.time = time ?? null;
    }

    private _setOpen({open}: any) {
        this.open = open ?? null;
    }

    private _setHigh({high}: any) {
        this.high = high ?? null;
    }

    private _setLow({low}: any) {
        this.low = low ?? null;
    }

    private _setClose({close}: any) {
        this.close = close ?? null;
    }

    private _setVolume({volume}: any) {
        this.volume = volume ?? null;
    }

    private _setComplete({complete}: any) {
        this.complete = complete ?? false;
    }

    // null when the backend left a price out: such a row cannot be drawn.
    public toBar(): IBar | null {
        const {time, open, high, low, close} = this;
        if (time === null || open === null || high === null || low === null || close === null) {
            return null;
        }
        return {time, open, high, low, close, volume: this.volume ?? 0, complete: this.complete};
    }
}
