import {IStartSyncParams} from '../../data';

export interface ISyncGroup {
    key: string;
    label: string;
    instruments: {id: string; label: string}[];
}

export interface ISyncForm {
    groups: ISyncGroup[];
    disabled: boolean;         // no token, or a sync is already running
    starting: boolean;
    onStart: (params: IStartSyncParams) => void;
}
