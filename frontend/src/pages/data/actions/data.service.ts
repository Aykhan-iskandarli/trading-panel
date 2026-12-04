import axiosInstance from 'core/configs/axios.config';
import axiosSilentConfig from 'core/configs/axios-silent.config';
import {API} from 'core/configs/api.config';
import MarketStatusModel from '../models/market-status.model';
import SyncJobModel from '../models/sync-job.model';
import {ISaveTokenParams, IStartSyncParams} from '../data';

// GET — token configured? + the current / last sync job (polled while a job runs: silent)
export const getMarketStatus = (): Promise<MarketStatusModel> => {
    return axiosSilentConfig.get(API.marketStatus)
        .then((res) => new MarketStatusModel(res.data));
};

// PUT — store the OANDA token in backend/.env (accepted only from this computer)
export const saveToken = (params: ISaveTokenParams): Promise<boolean> => {
    return axiosInstance.put(API.marketToken, params)
        .then((res) => res.data?.configured ?? false);
};

// POST — start a background sync (only what is missing is fetched)
export const startSync = (params: IStartSyncParams): Promise<SyncJobModel> => {
    return axiosInstance.post(API.marketSync, params)
        .then((res) => new SyncJobModel(res.data));
};

// POST — stop the running sync after the current page
export const cancelSync = (): Promise<boolean> => {
    return axiosInstance.post(API.marketSyncCancel)
        .then((res) => res.data?.cancelled ?? false);
};
