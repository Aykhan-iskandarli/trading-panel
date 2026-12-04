import {useQuery} from 'react-query';
import MarketStatusModel from '../models/market-status.model';
import {getMarketStatus} from './data.service';

// Polls every second while a sync runs, otherwise stays put.
export const useGetMarketStatus = () => {
    return useQuery<MarketStatusModel, Error>(['market-status'], () => {
        return getMarketStatus();
    }, {
        refetchInterval: (data) => (data?.job?.status === 'running' ? 1000 : false),
        staleTime: 0,
        retry: false,
        retryOnMount: false,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};
