import {IOandaEnvironment} from '../data';
import SyncJobModel from './sync-job.model';

export default class MarketStatusModel {
    public configured: boolean = false;
    public environment: IOandaEnvironment = 'practice';
    public job: SyncJobModel | null = null;

    constructor(item: any) {
        this._setConfigured(item);
        this._setEnvironment(item);
        this._setJob(item);
    }

    private _setConfigured({oanda}: any) {
        this.configured = oanda?.configured ?? false;
    }

    private _setEnvironment({oanda}: any) {
        this.environment = oanda?.environment === 'live' ? 'live' : 'practice';
    }

    private _setJob({job}: any) {
        this.job = job ? new SyncJobModel(job) : null;
    }
}
