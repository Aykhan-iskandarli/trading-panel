import {isAxiosError} from 'axios';
import axiosSilentConfig from 'core/configs/axios-silent.config';
import {API} from 'core/configs/api.config';
import InstrumentsModel from '../models/instruments.model';
import CandlesPageModel from '../models/candles-page.model';
import IndicatorsResultModel from '../models/indicators-result.model';
import ReplayPageModel from '../models/replay-page.model';
import IndicatorSourceModel from '../models/indicator-source.model';
import QuoteModel from '../models/quote.model';
import {IGetCandlesParams, IGetIndicatorsParams, IGetReplayFramesParams} from '../chart';

// GET — instruments, their partners and the timeframes that have data
export const getInstruments = (): Promise<InstrumentsModel> => {
    return axiosSilentConfig.get(API.instruments)
        .then((res) => new InstrumentsModel(res.data));
};

// GET — the last `limit` bars before `to` (no `to` = the newest bars).
// 404 means "nothing synced for this series": returned as an empty page, not an error.
export const getCandles = ({instrument, tf, to, limit}: IGetCandlesParams): Promise<CandlesPageModel> => {
    return axiosSilentConfig.get(API.candles, {params: {instrument, tf, to, limit}})
        .then((res) => new CandlesPageModel(res.data))
        .catch((error: unknown) => {
            if (isAxiosError(error) && error.response?.status === 404) {
                return new CandlesPageModel({instrument, tf, noData: true, bars: []});
            }
            throw error;
        });
};

// GET — last price and the day's change of every instrument (symbol list)
export const getQuotes = (): Promise<QuoteModel[]> => {
    return axiosSilentConfig.get(API.quotes)
        .then((res) => (res.data ?? []).map((i: any) => new QuoteModel(i)));
};

// GET — the ZEN version taken over from Jarvis and its input defaults (no Pine code)
export const getIndicatorSource = (): Promise<IndicatorSourceModel> => {
    return axiosSilentConfig.get(API.indicatorSource)
        .then((res) => new IndicatorSourceModel(res.data));
};

// POST — ask Jarvis right now for a new ZEN version (the toolbar's refresh button)
export const refreshIndicatorSource = (): Promise<IndicatorSourceModel> => {
    return axiosSilentConfig.post(API.indicatorSourceRefresh)
        .then((res) => new IndicatorSourceModel(res.data));
};

// GET — ported ZEN indicator objects (SD markers, SMT-F boxes, ...) for [from, to)
export const getIndicators = ({instrument, tf, from, to, modules, partners, sdTf, ssmtMode, settings}: IGetIndicatorsParams):
    Promise<IndicatorsResultModel> => {
    return axiosSilentConfig.get(API.indicators, {
        params: {
            instrument,
            tf,
            from,
            to,
            modules: modules.join(','),
            partners: partners.length ? partners.join(',') : 'none',
            sd_tf: sdTf,
            ssmt_mode: ssmtMode,
            settings: JSON.stringify(settings),
        },
    }).then((res) => new IndicatorsResultModel(res.data));
};

// GET - bar replay: the chart's forming candle after each step from `start` (built from M1)
export const getReplayFrames = ({instrument, tf, step, start}: IGetReplayFramesParams): Promise<ReplayPageModel> => {
    return axiosSilentConfig.get(API.replayFrames, {params: {instrument, tf, step, start}})
        .then((res) => new ReplayPageModel(res.data));
};
