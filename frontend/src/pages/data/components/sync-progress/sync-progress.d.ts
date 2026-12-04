import SyncJobModel from '../../models/sync-job.model';

export interface ISyncProgress {
    job: SyncJobModel;
    labels: Record<string, string>;   // instrument id -> display name
    cancelling: boolean;
    onCancel: () => void;
}
