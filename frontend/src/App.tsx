import {useEffect} from 'react';
import {ConfigProvider} from 'antd';
import {MotionConfig} from 'framer-motion';
import {QueryClient, QueryClientProvider} from 'react-query';
import {RouterProvider} from 'react-router-dom';
import {ToastContainer} from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import {useStore} from 'store/store.config';
import router from 'router/router';
import AuthGateComponent from 'core/layouts/auth-gate/auth-gate.component';
import {themeConfig} from 'core/configs/theme.config';
import useGlobalStyles from 'assets/styles/style';

const queryClient = new QueryClient();

function App() {

    useGlobalStyles();
    const lang = useStore('lang');

    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);

    return (
        <QueryClientProvider client={queryClient}>
            <ConfigProvider theme={themeConfig}>
                {/* reducedMotion="user": framer animations follow the OS "reduce motion" setting */}
                <MotionConfig reducedMotion='user'>
                    <AuthGateComponent>
                        <RouterProvider router={router} future={{v7_startTransition: true}}/>
                    </AuthGateComponent>
                </MotionConfig>
                <ToastContainer position='bottom-right' autoClose={5000} theme='dark' closeButton={false}/>
            </ConfigProvider>
        </QueryClientProvider>
    );
}

export default App;
