import {useMutation, useQueryClient} from 'react-query';
import {cancelSync, saveToken, startSync} from './data.service';
import {ISaveTokenParams, IStartSyncParams} from '../data';

export const useSaveToken = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (params: ISaveTokenParams) => {
            return saveToken(params);
        },
        onSuccess: () => {
            queryClient.invalidateQueries('market-status');
        },
    });
};

export const useStartSync = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (params: IStartSyncParams) => {
            return startSync(params);
        },
        onSuccess: () => {
            queryClient.invalidateQueries('market-status');
        },
    });
};

export const useCancelSync = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => {
            return cancelSync();
        },
        onSuccess: () => {
            queryClient.invalidateQueries('market-status');
        },
    });
};
