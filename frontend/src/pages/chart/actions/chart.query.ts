import {useInfiniteQuery, useQueries, useQuery} from 'react-query';
import {CANDLES_PAGE_SIZE} from 'core/configs/chart.config';
import InstrumentsModel from '../models/instruments.model';
import CandlesPageModel from '../models/candles-page.model';
import IndicatorsResultModel from '../models/indicators-result.model';
import ReplayPageModel from '../models/replay-page.model';
import IndicatorSourceModel from '../models/indicator-source.model';
import QuoteModel from '../models/quote.model';
import {IGetIndicatorsParams} from '../chart';
import {getCandles, getIndicators, getIndicatorSource, getInstruments, getQuotes, getReplayFrames} from './chart.service';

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

// Prices of the symbol list: polled only while it is open.
export const useGetQuotes = (enabled: boolean) => {
    return useQuery<QuoteModel[], Error>(['quotes'], () => {
        return getQuotes();
    }, {
        enabled,
        refetchInterval: enabled ? 3000 : false,
        keepPreviousData: true,
        retry: false,
        refetchOnWindowFocus: false,
    });
};

// A new version published in Jarvis reaches open charts within about a minute (the backend
// asks Jarvis every minute, the chart asks the backend every minute).
export const useGetIndicatorSource = (enabled: boolean = true) => {
    return useQuery<IndicatorSourceModel, Error>(['indicator-source'], () => {
        return getIndicatorSource();
    }, {
        enabled,
        refetchInterval: 60_000,
        staleTime: 30_000,
        retry: false,
        refetchOnWindowFocus: true,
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
        // A short hiccup (backend restarting, the session cookie just set after login) is not an error:
        // the loader stays while it tries again (1s, 2s, 4s, then every 5s); the error shows only after ~25s.
        retry: 7,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
        retryOnMount: false,
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
    });
};

// Candles of other symbols an indicator compares with (Correlation, Ratio, Spread): the newest page,
// refreshed every minute while live.
export const useGetCompareCandles = (instruments: string[], tf: string, until: number | null) => useQueries(
    instruments.map((instrument) => ({
        queryKey: ['candles-compare', instrument, tf, until],
        queryFn: () => getCandles({instrument, tf, to: until ?? undefined, limit: CANDLES_PAGE_SIZE}),
        staleTime: 60_000,
        refetchInterval: until === null ? 60_000 : false as const,
        retry: false,
        refetchOnWindowFocus: false,
    })),
);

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
