export type ISeriesStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
export type IJobStatus = 'running' | 'done' | 'failed' | 'cancelled';
export type IOandaEnvironment = 'practice' | 'live';

export interface ISeriesProgress {
    instrument: string | null;
    tf: string | null;
    status: ISeriesStatus | null;
    written: number;
    current: number | null;      // open time of the last stored bar
    error: string | null;
}

export interface ISyncJob {
    id: string | null;
    days: number | null;
    start: number | null;
    end: number | null;
    status: IJobStatus | null;
    finished: number | null;
    items: ISeriesProgress[];
}

export interface ISaveTokenParams {
    token: string;
    environment: IOandaEnvironment;
}

export interface IStartSyncParams {
    instruments: string[];
    tfs: string[];
    days: number;
}
