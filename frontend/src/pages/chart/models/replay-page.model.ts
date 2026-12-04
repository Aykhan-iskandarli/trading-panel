import {IReplayFrame} from '../chart';

const toFrame = (raw: any): IReplayFrame | null => {
    const {t, time, open, high, low, close} = raw ?? {};
    if ([t, time, open, high, low, close].some((v) => typeof v !== 'number')) {
        return null;
    }
    return {t, time, open, high, low, close, volume: raw.volume ?? 0, complete: !!raw.complete};
};

export default class ReplayPageModel {
    public instrument: string | null = null;
    public tf: string | null = null;
    public start: number = 0;
    public bucket: number = 0;                    // stored bars from here on are the future
    public base: IReplayFrame | null = null;      // the candle already forming at `start`
    public frames: IReplayFrame[] = [];
    public next: number | null = null;

    constructor(item: any) {
        this._setMeta(item);
        this._setFrames(item);
    }

    private _setMeta({instrument, tf, start, bucket, next}: any) {
        this.instrument = instrument ?? null;
        this.tf = tf ?? null;
        this.start = start ?? 0;
        this.bucket = bucket ?? this.start;
        this.next = typeof next === 'number' ? next : null;
    }

    private _setFrames({base, frames}: any) {
        this.base = base ? toFrame(base) : null;
        this.frames = (frames ?? []).map(toFrame).filter((f: IReplayFrame | null): f is IReplayFrame => f !== null);
    }
}
