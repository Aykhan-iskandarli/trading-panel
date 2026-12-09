import {useCallback, useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import LoaderComponent from 'core/shared/loader/loader.component';
import {useGetAuthMe} from 'core/auth/auth.query';
import {AUTH_EVENT} from 'core/configs/auth-events';
import LoginScreenComponent from './login-screen.component';
import WelcomeComponent from './welcome.component';
import {useAuthGateStyles} from './auth-gate.style';
import {IAuthGate, ILoginStep} from './auth-gate';

type IStage = 'welcome' | 'signin' | 'signup';

// "/" is the welcome page, "/login" and "/join/<invite>" the login page (the browser's Back works).
const stageOf = (): IStage => {
    const path = window.location.pathname;
    if (/^\/join\//.test(path)) return 'signup';
    if (/^\/login\/?$/.test(path)) return new URLSearchParams(window.location.search).get('plan') ? 'signup' : 'signin';
    return 'welcome';
};

// Development only: "?preview=welcome" / "?preview=login" shows those pages even when logged in.
const preview = (): IStage | null => {
    if (!import.meta.env.DEV) return null;
    const p = new URLSearchParams(window.location.search).get('preview');
    return p === 'welcome' ? 'welcome' : p === 'login' ? 'signin' : p === 'signup' ? 'signup' : null;
};

// Without a session: the welcome page, then the login page. With one: the app.
// Local development without login settings: the server says login is off, the app opens.
function AuthGateComponent({children}: IAuthGate) {
    const classes = useAuthGateStyles();
    const {data, isLoading, isError, refetch} = useGetAuthMe();
    const [forced] = useState(preview);
    const [stage, setStage] = useState<IStage>(() => forced ?? stageOf());

    useEffect(() => {
        const onAuth = () => {
            refetch();
        };
        window.addEventListener(AUTH_EVENT, onAuth);
        return () => window.removeEventListener(AUTH_EVENT, onAuth);
    }, [refetch]);

    useEffect(() => {
        if (forced) return undefined;
        const onPop = () => setStage(stageOf());
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, [forced]);

    const goTo = useCallback((next: IStage, url: string) => {
        if (!forced) window.history.pushState(null, '', url);
        setStage(next);
        window.scrollTo({top: 0});
    }, [forced]);
    const handleChoose = useCallback(() => goTo('signup', '/login?plan=free'), [goTo]);
    const handleSignin = useCallback(() => goTo('signin', '/login'), [goTo]);
    const handleHome = useCallback(() => goTo('welcome', '/'), [goTo]);

    if (isLoading) {
        return <div className={classes.loading}><LoaderComponent/></div>;
    }
    const open = !isError && !!data && data.configured && (!data.enabled || !!data.user);
    if (open && !forced) {
        // Logged in on /login or /join/...: the app starts at the chart.
        if (stage !== 'welcome' || /^\/(login|join)/.test(window.location.pathname)) {
            window.history.replaceState(null, '', '/');
        }
        return <>{children}</>;
    }

    return (
        <AnimatePresence mode='wait'>
            <motion.div key={stage === 'welcome' ? 'welcome' : 'login'} initial={{opacity: 0}} animate={{opacity: 1}}
                        exit={{opacity: 0}} transition={{duration: 0.35}}>
                {stage === 'welcome'
                    ? <WelcomeComponent onChoose={handleChoose} onSignin={handleSignin}/>
                    : (
                        <LoginScreenComponent state={isError ? null : data ?? null} onRetry={refetch}
                                              initialStep={stage as ILoginStep} onHome={handleHome}/>
                    )}
            </motion.div>
        </AnimatePresence>
    );
}

export default AuthGateComponent;
