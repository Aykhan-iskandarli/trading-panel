import {configureStore} from '@reduxjs/toolkit';
import {useSelector} from 'react-redux';
import {persistReducer, persistStore} from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import rootReducer from './store.reducer';
import {environment} from 'journal/core/configs/app.config';
import {IState} from './store';

const persistConfig = {
    key: environment.applicationName,
    storage,
    whitelist: ['profile', 'leftMenu', 'monthlyTarget', 'milestones', 'lastDaySummary'],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
    reducer: persistedReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: false,
        }),
});

export const persistor = persistStore(store);

export const useStore = <K extends keyof IState>(key: K): IState[K] => {
    return useSelector((state: IState) => state[key]);
};
