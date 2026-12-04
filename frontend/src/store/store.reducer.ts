import {AnyAction, createSlice, PayloadAction} from '@reduxjs/toolkit';
import {ILang} from 'assets/lang/lang';
import {IChartAppearance} from 'pages/chart/helpers/drawings/drawings';
import {DEFAULT_APPEARANCE} from 'core/configs/chart.config';
import {IIndicatorModuleKey, IState, ITimeZone} from './store';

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
    partnersOff: [],          // Pine: all partners on
    magnet: true,
    appearance: DEFAULT_APPEARANCE,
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
            state.appearance = action.payload;
        },
        togglePartnerOff: (state: IState, action: PayloadAction<string>) => {
            const off = state.partnersOff.includes(action.payload);
            state.partnersOff = off
                ? state.partnersOff.filter((p) => p !== action.payload)
                : [...state.partnersOff, action.payload];
        },
    },
    extraReducers: (builder) => {
        // Older persisted state has no indicator fields: keep the defaults then.
        builder.addCase('persist/REHYDRATE', (state, action: AnyAction) => {
            const saved = action.payload as Partial<IState> | undefined;
            if (saved) {
                state.modules = saved.modules ?? initialState.modules;
                state.sdTf = saved.sdTf ?? initialState.sdTf;
                state.partnersOff = saved.partnersOff ?? [];
                state.ssmtMode = saved.ssmtMode ?? initialState.ssmtMode;
                state.magnet = saved.magnet ?? initialState.magnet;
                state.appearance = {...DEFAULT_APPEARANCE, ...(saved.appearance ?? {})};
            }
        });
    },
});

export const {
    setLang, setTimeZone, setInstrument, setTimeframe, setPartner, setSyncCharts, toggleModule, setSdTf,
    setSsmtMode, togglePartnerOff, setMagnet, setAppearance,
} = rootSlice.actions;
export default rootSlice.reducer;
