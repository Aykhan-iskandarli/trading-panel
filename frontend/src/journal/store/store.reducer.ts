import {AnyAction, createSlice, PayloadAction} from '@reduxjs/toolkit';
import {az} from 'journal/assets/lang/az';
import {en} from 'journal/assets/lang/en';
import {ru} from 'journal/assets/lang/ru';
import {ILang} from 'journal/assets/lang/lang';
import {environment} from 'journal/core/configs/app.config';
import {IMascotReaction, IProfile, IState} from './store';

const languages = {az, en, ru};

const savedLang = (localStorage.getItem(`${environment.applicationName}-locale`) as ILang | null) ?? 'az';

document.documentElement.lang = savedLang;

const initialState: IState = {
    loader: false,
    locale: languages[savedLang] ?? az,
    languages: [
        {id: 1, key: 'az', value: 'Az'},
        {id: 2, key: 'en', value: 'En'},
        {id: 3, key: 'ru', value: 'Ru'},
    ],
    leftMenu: true,
    mobileMenuOpen: false,
    profile: null,
    mascotReaction: null,
    monthlyTarget: null,
    milestones: [],
    lastDaySummary: null,
};

export const rootSlice = createSlice({
    name: 'root',
    initialState,
    reducers: {
        setLoader: (state: IState, action: PayloadAction<boolean>) => {
            state.loader = action.payload;
        },
        setLocale: (state: IState, action: PayloadAction<ILang>) => {
            state.locale = languages[action.payload];
            localStorage.setItem(`${environment.applicationName}-locale`, action.payload);
            document.documentElement.lang = action.payload;
        },
        setLeftMenu: (state: IState, action: PayloadAction<boolean>) => {
            state.leftMenu = action.payload;
        },
        setMobileMenuOpen: (state: IState, action: PayloadAction<boolean>) => {
            state.mobileMenuOpen = action.payload;
        },
        setProfile: (state: IState, action: PayloadAction<IProfile>) => {
            state.profile = action.payload;
        },
        removeProfile: (state: IState) => {
            state.profile = null;
        },
        setMascotReaction: (state: IState, action: PayloadAction<Omit<IMascotReaction, 'key'>>) => {
            state.mascotReaction = {...action.payload, key: Date.now()};
        },
        clearMascotReaction: (state: IState) => {
            state.mascotReaction = null;
        },
        setMonthlyTarget: (state: IState, action: PayloadAction<number | null>) => {
            state.monthlyTarget = action.payload;
        },
        setMilestones: (state: IState, action: PayloadAction<string[]>) => {
            state.milestones = action.payload;
        },
        setLastDaySummary: (state: IState, action: PayloadAction<string>) => {
            state.lastDaySummary = action.payload;
        },
    },
    extraReducers: (builder) => {
        // Köhnə saxlanmış state-də yeni sahələr yoxdur — array undefined qalmasın.
        builder.addCase('persist/REHYDRATE', (state: IState, action: AnyAction) => {
            if (action.payload) {
                state.milestones = action.payload.milestones ?? [];
            }
        });
    },
});

export const {
    setLoader,
    setLocale,
    setLeftMenu,
    setMobileMenuOpen,
    setProfile,
    removeProfile,
    setMascotReaction,
    clearMascotReaction,
    setMonthlyTarget,
    setMilestones,
    setLastDaySummary,
} = rootSlice.actions;

export default rootSlice.reducer;
