import {IIndicatorParams} from '../chart';

// GET /api/indicator/source: the ZEN version published in Jarvis and its input defaults.
export default class IndicatorSourceModel {
    public configured: boolean = false;
    public version: number | null = null;
    public name: string | null = null;
    public note: string | null = null;
    public createdAt: string | null = null;
    public error: string | null = null;
    public syncedAt: number | null = null;     // last successful check of Jarvis (epoch seconds)
    public outdated: boolean = false;          // Pine logic changed: the Python port needs updating
    public defaults: Partial<IIndicatorParams> = {};
    public sdTf: string | null = null;
    public ssmtMode: string | null = null;

    constructor(item: any) {
        this.configured = item?.configured ?? false;
        this.version = item?.version ?? null;
        this.name = item?.name ?? null;
        this.note = item?.note ?? null;
        this.createdAt = item?.created_at ?? null;
        this.error = item?.error ?? null;
        this.syncedAt = item?.synced_at ?? null;
        this.outdated = item?.outdated ?? false;
        this._setDefaults(item);
    }

    // sdTf / ssmtMode are their own store fields, the rest are the dialog inputs.
    private _setDefaults({defaults}: any) {
        const {sdTf, ssmtMode, ...rest} = (defaults ?? {}) as Record<string, unknown>;
        this.defaults = rest as Partial<IIndicatorParams>;
        this.sdTf = typeof sdTf === 'string' ? sdTf : null;
        this.ssmtMode = typeof ssmtMode === 'string' ? ssmtMode : null;
    }
}
