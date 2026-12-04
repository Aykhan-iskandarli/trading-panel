import {IJobStatus, ISyncJob} from '../data';
import SeriesProgressModel from './series-progress.model';

export default class SyncJobModel implements ISyncJob {
    public id: string | null = null;
    public days: number | null = null;
    public start: number | null = null;
    public end: number | null = null;
    public status: IJobStatus | null = null;
    public finished: number | null = null;
    public items: SeriesProgressModel[] = [];

    constructor(item: any) {
        this._setId(item);
        this._setDays(item);
        this._setStart(item);
        this._setEnd(item);
        this._setStatus(item);
        this._setFinished(item);
        this._setItems(item);
    }

    private _setId({id}: any) {
        this.id = id ?? null;
    }

    private _setDays({days}: any) {
        this.days = days ?? null;
    }

    private _setStart({start}: any) {
        this.start = start ?? null;
    }

    private _setEnd({end}: any) {
        this.end = end ?? null;
    }

    private _setStatus({status}: any) {
        this.status = status ?? null;
    }

    private _setFinished({finished}: any) {
        this.finished = finished ?? null;
    }

    private _setItems({items}: any) {
        this.items = items?.map((i: any) => new SeriesProgressModel(i)) ?? [];
    }

    // 0..1 for one series: how far its last stored bar is through the requested range.
    public fraction(item: SeriesProgressModel): number {
        if (item.status === 'done') {
            return 1;
        }
        if (item.current === null || this.start === null || this.end === null || this.end <= this.start) {
            return 0;
        }
        return Math.max(0, Math.min(1, (item.current - this.start) / (this.end - this.start)));
    }

    public get overall(): number {
        if (!this.items.length) {
            return 0;
        }
        const finished = (s: string | null) => s === 'done' || s === 'failed' || s === 'cancelled';
        return this.items.reduce((sum, i) => sum + (finished(i.status) ? 1 : this.fraction(i)), 0) / this.items.length;
    }
}
