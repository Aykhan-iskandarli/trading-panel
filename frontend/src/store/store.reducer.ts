import {AnyAction, createSlice, PayloadAction} from '@reduxjs/toolkit';
import {ILang} from 'assets/lang/lang';
import {IChartAppearance} from 'pages/chart/helpers/drawings/drawings';
import {DEFAULT_APPEARANCE, DEFAULT_TF_FAVORITES} from 'core/configs/chart.config';
import {normalizeSizes} from 'pages/chart/helpers/split';
import {DEFAULT_INDICATOR_PARAMS, indicatorOverrides, mergeIndicatorParams} from 'pages/chart/helpers/indicator-params';
import {IIndicatorParams} from 'pages/chart/chart';
import {IIndicatorBase, IChartType, IIndicatorModuleKey, IScaleMode, IState, ITechnical, ITimeZone} from './store';

const CHART_TYPES: IChartType[] = ['bars', 'candles', 'hollow', 'line', 'area', 'baseline', 'heikin'];

const initialState: IState = {
    lang: 'az',
    timeZone: 'America/New_York',
    instrument: 'XAU_USD',
    timeframe: 'H1',
    partner: 'XAG_USD',
    syncCharts: true,
    modules: ['sd', 'smt_fill'],
    sdTf: 'H4',               // Pine: "HTF Timeframe" default 4H
    ssmtMode: '90m',          // Pine: "Cycle növü" default "90 Dəqiqə"
    magnet: true,
    appearance: DEFAULT_APPEARANCE,
    partner2: null,
    partner3: null,
    splitSizes: [],
    indicatorParams: DEFAULT_INDICATOR_PARAMS,
    indicatorOverrides: {},
    indicatorBase: {params: DEFAULT_INDICATOR_PARAMS, sdTf: 'H4', ssmtMode: '90m'},
    favorites: ['XAU_USD'],
    fullscreen: false,
    technicals: [],
    indicatorFavorites: [],
    tfFavorites: DEFAULT_TF_FAVORITES,
    scaleMode: 'normal',
    chartType: 'candles',
    watchlistOpen: false,
    zenOnChart: true,
};

export const rootSlice = createSlice({
    name: 'root',
    initialState,
    reducers: {
        setLang: (state: IState, action: PayloadAction<ILang>) => {
            state.lang = action.payload;
        },
        setTimeZone: (state: IState, action: PayloadAction<ITimeZone>) => {
            state.timeZone = action.payload;
        },
        setInstrument: (state: IState, action: PayloadAction<string>) => {
            state.instrument = action.payload;
        },
        setTimeframe: (state: IState, action: PayloadAction<string>) => {
            state.timeframe = action.payload;
        },
        setPartner: (state: IState, action: PayloadAction<string | null>) => {
            state.partner = action.payload;
            // The third chart needs a second chart, and never shows the same instrument twice.
            if (action.payload === null || action.payload === state.partner2) {
                state.partner2 = null;
            }
            if (state.partner2 === null || action.payload === state.partner3) {
                state.partner3 = null;
            }
        },
        setPartner2: (state: IState, action: PayloadAction<string | null>) => {
            state.partner2 = state.partner && action.payload !== state.partner ? action.payload : null;
            // The fourth chart needs a third one, and never repeats one shown.
            if (state.partner2 === null || state.partner2 === state.partner3) {
                state.partner3 = null;
            }
        },
        setPartner3: (state: IState, action: PayloadAction<string | null>) => {
            const taken = [state.partner, state.partner2];
            state.partner3 = state.partner2 && !taken.includes(action.payload) ? action.payload : null;
        },
        setSyncCharts: (state: IState, action: PayloadAction<boolean>) => {
            state.syncCharts = action.payload;
        },
        toggleModule: (state: IState, action: PayloadAction<IIndicatorModuleKey>) => {
            const on = state.modules.includes(action.payload);
            state.modules = on ? state.modules.filter((m) => m !== action.payload) : [...state.modules, action.payload];
        },
        setSdTf: (state: IState, action: PayloadAction<string>) => {
            state.sdTf = action.payload;
        },
        setSsmtMode: (state: IState, action: PayloadAction<string>) => {
            state.ssmtMode = action.payload;
        },
        setMagnet: (state: IState, action: PayloadAction<boolean>) => {
            state.magnet = action.payload;
        },
        setAppearance: (state: IState, action: PayloadAction<IChartAppearance>) => {
            const gridChosen = action.payload.gridChosen || action.payload.grid !== state.appearance.grid;
            state.appearance = {...action.payload, gridChosen};
        },
        setIndicatorParams: (state: IState, action: PayloadAction<IIndicatorParams>) => {
            state.indicatorParams = action.payload;
            state.indicatorOverrides = indicatorOverrides(action.payload, state.indicatorBase.params);
        },
        // A new Jarvis version: its defaults go under the user's own changes. sdTf / ssmtMode
        // follow it only while the user has kept them at the previous default.
        setIndicatorBase: (state: IState, action: PayloadAction<IIndicatorBase>) => {
            const prev = state.indicatorBase;
            if (state.sdTf === prev.sdTf) {
                state.sdTf = action.payload.sdTf;
            }
            if (state.ssmtMode === prev.ssmtMode) {
                state.ssmtMode = action.payload.ssmtMode;
            }
            state.indicatorBase = action.payload;
            state.indicatorParams = mergeIndicatorParams(state.indicatorOverrides, action.payload.params);
            state.indicatorOverrides = indicatorOverrides(state.indicatorParams, action.payload.params);
        },
        toggleFavorite: (state: IState, action: PayloadAction<string>) => {
            const id = action.payload;
            state.favorites = state.favorites.includes(id) ? state.favorites.filter((f) => f !== id) : [...state.favorites, id];
        },
        setFullscreen: (state: IState, action: PayloadAction<boolean>) => {
            state.fullscreen = action.payload;
        },
        addTechnical: (state: IState, action: PayloadAction<ITechnical>) => {
            state.technicals = [...state.technicals, action.payload];
        },
        updateTechnical: (state: IState, action: PayloadAction<ITechnical>) => {
            state.technicals = state.technicals.map((t) => (t.id === action.payload.id ? action.payload : t));
        },
        removeTechnical: (state: IState, action: PayloadAction<string>) => {
            state.technicals = state.technicals.filter((t) => t.id !== action.payload);
        },
        setWatchlistOpen: (state: IState, action: PayloadAction<boolean>) => {
            state.watchlistOpen = action.payload;
        },
        setChartType: (state: IState, action: PayloadAction<IChartType>) => {
            state.chartType = action.payload;
        },
        setScaleMode: (state: IState, action: PayloadAction<IScaleMode>) => {
            state.scaleMode = action.payload;
        },
        setZenOnChart: (state: IState, action: PayloadAction<boolean>) => {
            state.zenOnChart = action.payload;
        },
        toggleIndicatorFavorite: (state: IState, action: PayloadAction<string>) => {
            const id = action.payload;
            state.indicatorFavorites = state.indicatorFavorites.includes(id)
                ? state.indicatorFavorites.filter((f) => f !== id) : [...state.indicatorFavorites, id];
        },
        toggleTfFavorite: (state: IState, action: PayloadAction<string>) => {
            const tf = action.payload;
            state.tfFavorites = state.tfFavorites.includes(tf)
                ? state.tfFavorites.filter((f) => f !== tf) : [...state.tfFavorites, tf];
        },
        setSplitSizes: (state: IState, action: PayloadAction<number[]>) => {
            state.splitSizes = normalizeSizes(action.payload);
        },
    },
    extraReducers: (builder) => {
        // Older persisted state has no indicator fields: keep the defaults then.
        builder.addCase('persist/REHYDRATE', (state, action: AnyAction) => {
            const saved = action.payload as Partial<IState> | undefined;
            if (saved) {
                state.modules = saved.modules ?? initialState.modules;
                state.sdTf = saved.sdTf ?? initialState.sdTf;
                state.ssmtMode = saved.ssmtMode ?? initialState.ssmtMode;
                state.magnet = saved.magnet ?? initialState.magnet;
                state.appearance = {...DEFAULT_APPEARANCE, ...(saved.appearance ?? {})};
                // Candles still in the old default colours follow the new default.
                if (state.appearance.upColor?.toUpperCase() === '#2BD99F') {
                    state.appearance.upColor = DEFAULT_APPEARANCE.upColor;
                }
                if (state.appearance.downColor?.toUpperCase() === '#FF5C7A') {
                    state.appearance.downColor = DEFAULT_APPEARANCE.downColor;
                }
                // Saved before borders / wicks had their own colours: they keep following the body.
                const old = saved.appearance as Partial<IState['appearance']> | undefined;
                if (old && !old.wickUpColor) {
                    state.appearance.borderUpColor = state.appearance.upColor;
                    state.appearance.borderDownColor = state.appearance.downColor;
                    state.appearance.wickUpColor = state.appearance.upColor;
                    state.appearance.wickDownColor = state.appearance.downColor;
                }
                if (!state.appearance.gridChosen) {
                    state.appearance.grid = DEFAULT_APPEARANCE.grid;   // saved before the default became off
                }
                // Saved before the grid had its vertical / horizontal switches: both follow the old one.
                if (old && old.vertGrid === undefined) {
                    state.appearance.vertGrid = state.appearance.grid;
                    state.appearance.horzGrid = state.appearance.grid;
                }
                state.partner2 = saved.partner2 ?? null;
                state.partner3 = saved.partner3 ?? null;
                // Older versions saved every input: those equal to today's defaults stop being pinned.
                state.indicatorParams = mergeIndicatorParams(
                    {...(saved.indicatorParams ?? {}), ...(saved.indicatorOverrides ?? {})}, state.indicatorBase.params,
                );
                state.indicatorOverrides = indicatorOverrides(state.indicatorParams, state.indicatorBase.params);
                state.favorites = Array.isArray(saved.favorites) ? saved.favorites : initialState.favorites;
                state.splitSizes = Array.isArray(saved.splitSizes) ? normalizeSizes(saved.splitSizes) : [];
                state.technicals = Array.isArray(saved.technicals) ? saved.technicals : [];
                state.indicatorFavorites = Array.isArray(saved.indicatorFavorites) ? saved.indicatorFavorites : [];
                state.tfFavorites = Array.isArray(saved.tfFavorites) ? saved.tfFavorites : DEFAULT_TF_FAVORITES;
                state.zenOnChart = saved.zenOnChart ?? true;
                state.watchlistOpen = saved.watchlistOpen ?? false;
                state.chartType = CHART_TYPES.includes(saved.chartType as IChartType) ? saved.chartType as IChartType : 'candles';
                state.scaleMode = saved.scaleMode === 'log' || saved.scaleMode === 'percent' ? saved.scaleMode : 'normal';
            }
        });
    },
});

export const {
    setLang, setTimeZone, setInstrument, setTimeframe, setPartner, setSyncCharts, toggleModule, setSdTf,
    setSsmtMode, setMagnet, setAppearance, setPartner2, setPartner3, setSplitSizes, setFullscreen,
    setIndicatorParams, setIndicatorBase, toggleFavorite, addTechnical, updateTechnical, removeTechnical,
    toggleIndicatorFavorite, toggleTfFavorite, setZenOnChart, setScaleMode, setChartType, setWatchlistOpen,
} = rootSlice.actions;
export default rootSlice.reducer;
