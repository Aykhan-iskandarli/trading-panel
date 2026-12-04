import {useInfiniteQuery, useQuery} from 'react-query';
import {CANDLES_PAGE_SIZE} from 'core/configs/chart.config';
import InstrumentsModel from '../models/instruments.model';
import CandlesPageModel from '../models/candles-page.model';
import IndicatorsResultModel from '../models/indicators-result.model';
import ReplayPageModel from '../models/replay-page.model';
import {IGetIndicatorsParams} from '../chart';
import {getCandles, getIndicators, getInstruments, getReplayFrames} from './chart.service';

export const useGetInstruments = () => {
    return useQuery<InstrumentsModel, Error>(['instruments'], () => {
        return getInstruments();
    }, {
        // The API may still be starting (npm start): try again every 3 s until it answers.
        refetchInterval: (_data, query) => (query.state.status === 'error' ? 3000 : false),
        staleTime: 60_000,
        retry: false,
        retryOnMount: false,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};

// Recomputed when the loaded range or the settings change; nothing is asked with no module on.
export const useGetIndicators = (params: IGetIndicatorsParams | null) => {
    return useQuery<IndicatorsResultModel, Error>(['indicators', params], () => {
        return getIndicators(params as IGetIndicatorsParams);
    }, {
        enabled: !!params && params.modules.length > 0,
        keepPreviousData: true,
        staleTime: 60_000,
        retry: false,
        retryOnMount: false,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};

// Page 0 = newest bars; each next page is the block of bars just before the previous one.
// In replay, `until` is the replay start: the history ends there.
export const useGetCandleHistory = (instrument: string | null, tf: string, until: number | null = null) => {
    return useInfiniteQuery<CandlesPageModel, Error>(['candles', instrument, tf, until], ({pageParam}) => {
        return getCandles({instrument: instrument ?? '', tf, to: pageParam ?? until ?? undefined, limit: CANDLES_PAGE_SIZE});
    }, {
        enabled: !!instrument,
        getNextPageParam: (last) => (last.hasMore && last.bars.length ? last.bars[0].time : undefined),
        staleTime: Infinity,
        cacheTime: 5 * 60_000,
        retry: false,
        retryOnMount: false,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};

// Bar replay frames from `start`; next pages continue where the previous one stopped.
export const useGetReplayFrames = (instrument: string | null, tf: string, step: string, start: number | null) => {
    return useInfiniteQuery<ReplayPageModel, Error>(['replay', instrument, tf, step, start], ({pageParam}) => {
        return getReplayFrames({instrument: instrument ?? '', tf, step, start: pageParam ?? start ?? 0});
    }, {
        enabled: !!instrument && start !== null,
        getNextPageParam: (last) => last.next ?? undefined,
        staleTime: Infinity,
        cacheTime: 2 * 60_000,
        retry: 1,
        retryOnMount: false,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};
