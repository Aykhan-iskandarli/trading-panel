import {useQuery} from 'react-query';
import TradeModel from '../models/trade.model';
import {getTrades} from './trades.service';

export const useGetTrades = () => {
    return useQuery<TradeModel[], Error>(['trades'], () => {
        return getTrades();
    }, {
        staleTime: Infinity,
        cacheTime: Infinity,
        retry: false,
        retryOnMount: false,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};
