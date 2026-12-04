import {useQuery} from 'react-query';
import MarketStatusModel from '../models/market-status.model';
import {getMarketStatus} from './data.service';

// Every second while a sync runs; every 3 s while the API cannot be reached (it may still be
// starting), so the page recovers by itself; otherwise it stays put.
export const useGetMarketStatus = () => {
    return useQuery<MarketStatusModel, Error>(['market-status'], () => {
        return getMarketStatus();
    }, {
        refetchInterval: (data, query) => {
            if (query.state.status === 'error') {
                return 3000;
            }
            return data?.job?.status === 'running' ? 1000 : 5000;   // 5 s: the live card stays current
        },
        staleTime: 0,
        retry: false,
        retryOnMount: false,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};
