import {useEffect, useRef} from 'react';
import {useRoutes} from 'react-router-dom';
import {Provider} from 'react-redux';
import {PersistGate} from 'redux-persist/integration/react';
import {QueryClient, QueryClientProvider} from 'react-query';
import {ConfigProvider} from 'antd';
import {MotionConfig} from 'framer-motion';
import {useStore as useAppStore} from 'store/store.config';
import {persistor, store} from 'journal/store/store.config';
import {setLocale} from 'journal/store/store.reducer';
import {themeConfig} from 'journal/core/configs/theme.config';
import JournalLoaderComponent from './journal-loader';
import {journalRoutes} from './router/router';
import './App.scss';

const queryClient = new QueryClient();

// The trading journal inside the ZEN app: its own store (profile, targets...), queries and theme,
// in a box of its own (fixed backgrounds and menus stay inside it, its styles are scoped to it).
function JournalAppComponent() {

    const appLang = useAppStore('lang');
    const boxRef = useRef<HTMLDivElement>(null);
    const page = useRoutes(journalRoutes);

    // The journal speaks the app's language (it has no Turkish yet: English then).
    useEffect(() => {
        store.dispatch(setLocale(appLang === 'tr' ? 'en' : appLang));
    }, [appLang]);

    return (
        <div ref={boxRef} className='journal-app'>
            <Provider store={store}>
                <PersistGate loading={null} persistor={persistor}>
                    <QueryClientProvider client={queryClient}>
                        <ConfigProvider theme={themeConfig} getPopupContainer={() => boxRef.current ?? document.body}>
                            <MotionConfig reducedMotion='user'>
                                <div className='App'>
                                    {page}
                                    <JournalLoaderComponent/>
                                </div>
                            </MotionConfig>
                        </ConfigProvider>
                    </QueryClientProvider>
                </PersistGate>
            </Provider>
        </div>
    );
}

export default JournalAppComponent;
