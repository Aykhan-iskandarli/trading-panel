import {FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'framer-motion';
import {Button, Checkbox, Input} from 'antd';
import type {CheckboxChangeEvent} from 'antd/es/checkbox';
import {isAxiosError} from 'axios';
import classNames from 'classnames';
import {useStore} from 'store/store.config';
import {
    useForgotPassword, useGoogleLogin, usePasswordLogin, useRegister, useResendCode, useResetPassword, useVerifyEmail,
} from 'core/auth/auth.mutation';
import {useGetInvite} from 'core/auth/auth.query';
import useLocalization from 'assets/lang';
import logo from 'assets/logo/logo-160.jpg';
import LoginHeroComponent from './login-hero.component';
import CodeInputComponent from './code-input.component';
import GoogleButtonComponent from './google-button.component';
import {useLoginScreenStyles} from './login-screen.style';
import {ILoginScreen, ILoginStep} from './auth-gate';

const INVITE_KEY = 'zen.invite';
const RESEND_SECONDS = 60;
const KNOWN_ERRORS = [
    'bad_credentials', 'email_taken', 'bad_code', 'code_expired', 'too_many', 'weak_password', 'google_failed',
];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// The invite code from /join/<code> (or ?invite=); kept for the tab so a reload does not lose it.
const readInvite = (): string | null => {
    const path = window.location.pathname.match(/^\/join\/([\w-]{3,64})\/?$/);
    const query = new URLSearchParams(window.location.search).get('invite');
    const code = path?.[1] ?? query;
    if (code) {
        sessionStorage.setItem(INVITE_KEY, code);
        return code;
    }
    return sessionStorage.getItem(INVITE_KEY);
};

const errorOf = (e: unknown): string => {
    const detail = isAxiosError(e) ? (e.response?.data as {detail?: string} | undefined)?.detail : null;
    if (isAxiosError(e) && e.response?.status === 429) return 'too_many';
    return detail && KNOWN_ERRORS.includes(detail) ? detail : detail === 'not_verified' ? detail : 'login_failed';
};

type IFieldErrors = Partial<Record<'email' | 'password' | 'name', string>>;

// The login page: brand and an original chart on the left, the form on the right (alone on phones).
// One card walks through sign in / sign up / the emailed code / forgot / new password.
function LoginScreenComponent({state, onRetry, initialStep, onHome}: ILoginScreen) {
    const classes = useLoginScreenStyles();
    const translate = useLocalization();
    const lang = useStore('lang');
    const reduce = useReducedMotion();
    const invite = useMemo(readInvite, []);
    const inviteInfo = useGetInvite(invite);

    const [step, setStep] = useState<ILoginStep>(invite ? 'signup' : initialStep ?? 'signin');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [code, setCode] = useState('');
    const [news, setNews] = useState(true);
    const [fields, setFields] = useState<IFieldErrors>({});
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [cooldown, setCooldown] = useState(0);

    const login = usePasswordLogin();
    const registerUser = useRegister();
    const verify = useVerifyEmail();
    const resend = useResendCode();
    const forgot = useForgotPassword();
    const reset = useResetPassword();
    const google = useGoogleLogin();
    const inviteOk = !!invite && inviteInfo.data?.valid !== false;
    const inviteBad = !!invite && inviteInfo.data?.valid === false;

    useEffect(() => {
        if (cooldown <= 0) return undefined;
        const t = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
        return () => window.clearTimeout(t);
    }, [cooldown]);

    const go = useCallback((next: ILoginStep) => {
        setStep(next);
        setError(null);
        setFields({});
        setCode('');
        if (next !== 'signin') setNotice(null);
    }, []);

    const check = useCallback((need: {email?: boolean; password?: boolean; name?: boolean}) => {
        const bad: IFieldErrors = {};
        if (need.email && !email.trim()) bad.email = 'login_err_required';
        else if (need.email && !EMAIL_RE.test(email.trim())) bad.email = 'login_err_email';
        if (need.password && !password) bad.password = 'login_err_required';
        else if (need.password && password.length < 8) bad.password = 'login_err_weak_password';
        if (need.name && !name.trim()) bad.name = 'login_err_required';
        setFields(bad);
        return Object.keys(bad).length === 0;
    }, [email, password, name]);

    const sendCode = useCallback((purpose: 'verify' | 'reset') => {
        resend.mutate({email: email.trim(), purpose, lang}, {
            onSuccess: () => {
                setCooldown(RESEND_SECONDS);
                setNotice('login_code_sent');
            },
            onError: (e) => setError(errorOf(e)),
        });
    }, [resend, email, lang]);

    const handleSignin = useCallback(() => {
        if (!check({email: true})) return;
        if (!password) {
            setFields({password: 'login_err_required'});
            return;
        }
        login.mutate({email: email.trim(), password}, {
            onError: (e) => {
                const err = errorOf(e);
                if (err === 'not_verified') {
                    go('verify');
                    sendCode('verify');
                } else {
                    setError(err);
                }
            },
        });
    }, [check, password, login, email, go, sendCode]);

    const handleSignup = useCallback(() => {
        if (!check({email: true, password: true, name: true})) return;
        registerUser.mutate({email: email.trim(), password, name: name.trim(), news, invite: inviteOk ? invite : null, lang}, {
            onSuccess: (user) => {
                if (user) {
                    sessionStorage.removeItem(INVITE_KEY);   // logged in at once (email confirmation off)
                    return;
                }
                go('verify');
                setCooldown(RESEND_SECONDS);
            },
            onError: (e) => setError(errorOf(e)),
        });
    }, [check, registerUser, email, password, name, news, inviteOk, invite, lang, go]);

    const handleVerify = useCallback((value: string) => {
        if (value.length !== 6 || verify.isLoading) return;
        setError(null);
        verify.mutate({email: email.trim(), code: value}, {
            onSuccess: () => sessionStorage.removeItem(INVITE_KEY),
            onError: (e) => {
                setError(errorOf(e));
                setCode('');
            },
        });
    }, [verify, email]);

    const handleForgot = useCallback(() => {
        if (!check({email: true})) return;
        forgot.mutate({email: email.trim(), lang}, {
            onSuccess: () => {
                go('reset');
                setPassword('');
                setCooldown(RESEND_SECONDS);
            },
            onError: (e) => setError(errorOf(e)),
        });
    }, [check, forgot, email, lang, go]);

    const handleReset = useCallback(() => {
        if (code.length !== 6) {
            setError('bad_code');
            return;
        }
        if (!check({password: true})) return;
        reset.mutate({email: email.trim(), code, password}, {
            onSuccess: () => {
                go('signin');
                setPassword('');
                setNotice('login_reset_done');
            },
            onError: (e) => setError(errorOf(e)),
        });
    }, [code, check, reset, email, password, go]);

    const handleSubmit = useCallback((e: FormEvent) => {
        e.preventDefault();
        setError(null);
        if (step === 'signin') handleSignin();
        else if (step === 'signup') handleSignup();
        else if (step === 'verify') handleVerify(code);
        else if (step === 'forgot') handleForgot();
        else handleReset();
    }, [step, handleSignin, handleSignup, handleVerify, code, handleForgot, handleReset]);

    const handleGoogle = useCallback((credential: string) => {
        setError(null);
        google.mutate({credential, news, invite: inviteOk ? invite : null}, {
            onSuccess: () => sessionStorage.removeItem(INVITE_KEY),
            onError: () => setError('google_failed'),
        });
    }, [google, news, inviteOk, invite]);
    const handleGoogleError = useCallback(() => setError('google_failed'), []);

    const handleTab = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        go(e.currentTarget.dataset.step as ILoginStep);
    }, [go]);
    const handleBack = useCallback(() => go(step === 'reset' ? 'forgot' : step === 'verify' ? 'signup' : 'signin'), [go, step]);
    const handleForgotLink = useCallback(() => go('forgot'), [go]);
    const handleResend = useCallback(() => sendCode(step === 'reset' ? 'reset' : 'verify'), [sendCode, step]);
    const handleNews = useCallback((e: CheckboxChangeEvent) => setNews(e.target.checked), []);

    const busy = login.isLoading || registerUser.isLoading || verify.isLoading || forgot.isLoading
        || reset.isLoading || google.isLoading;
    const entry = step === 'signin' || step === 'signup';
    const fieldError = (key: keyof IFieldErrors) => (fields[key] ? (
        <span className={classes.fieldError} id={`login-${key}-err`} role='alert'>{translate(fields[key] as string)}</span>
    ) : null);

    if (!state) {
        return (
            <div className={classes.screen}>
                <main className={classes.offline}>
                    <img className={classes.offlineLogo} src={logo} alt=''/>
                    <p>{translate('login_offline')}</p>
                    <Button onClick={onRetry}>{translate('login_retry')}</Button>
                </main>
            </div>
        );
    }

    const emailField = (
        <label className={classes.field}>
            <span className={classes.label}>{translate('login_email')}</span>
            <Input size='large' type='email' value={email} autoComplete='email' inputMode='email'
                   status={fields.email ? 'error' : undefined} aria-invalid={!!fields.email}
                   aria-describedby={fields.email ? 'login-email-err' : undefined} disabled={busy}
                   onChange={(e) => setEmail(e.target.value)} autoFocus={step !== 'signup'}/>
            {fieldError('email')}
        </label>
    );
    const passwordField = (labelKey: string, autoComplete: string) => (
        <label className={classes.field}>
            <span className={classes.labelRow}>
                <span className={classes.label}>{translate(labelKey)}</span>
                {step === 'signin' ? (
                    <button type='button' className={classes.link} onClick={handleForgotLink}>
                        {translate('login_forgot_link')}
                    </button>
                ) : null}
            </span>
            <Input.Password size='large' value={password} autoComplete={autoComplete}
                            status={fields.password ? 'error' : undefined} aria-invalid={!!fields.password}
                            aria-describedby={fields.password ? 'login-password-err' : 'login-password-hint'}
                            disabled={busy} onChange={(e) => setPassword(e.target.value)}
                            iconRender={(visible) => (
                                <span className={classes.eye} aria-label={translate(visible ? 'login_hide_password' : 'login_show_password')}>
                                    <svg width='18' height='18' viewBox='0 0 18 18' aria-hidden='true' fill='none' stroke='currentColor' strokeWidth='1.3'>
                                        <path d='M1.5 9S4.2 3.8 9 3.8 16.5 9 16.5 9 13.8 14.2 9 14.2 1.5 9 1.5 9Z'/>
                                        <circle cx='9' cy='9' r='2.4'/>
                                        {visible ? null : <path d='M2.5 15.5 15.5 2.5'/>}
                                    </svg>
                                </span>
                            )}/>
            {fieldError('password')}
            {step !== 'signin' && !fields.password
                ? <span className={classes.hint} id='login-password-hint'>{translate('login_password_hint')}</span>
                : null}
        </label>
    );

    const titles: Record<ILoginStep, [string, string]> = {
        signin: ['login_signin_title', 'login_signin_text'],
        signup: ['login_signup_title', state.emailVerify ? 'login_signup_text' : 'login_signup_text_direct'],
        verify: ['login_verify_title', 'login_verify_text'],
        forgot: ['login_forgot_title', 'login_forgot_text'],
        reset: ['login_reset_title', 'login_reset_text'],
    };
    const submitKey: Record<ILoginStep, string> = {
        signin: 'login_submit_signin', signup: 'login_submit_signup', verify: 'login_submit_verify',
        forgot: 'login_submit_forgot', reset: 'login_submit_reset',
    };
    const motionProps = reduce
        ? {}
        : {initial: {opacity: 0, y: 8}, animate: {opacity: 1, y: 0}, exit: {opacity: 0, y: -6}, transition: {duration: 0.2, ease: [0.22, 1, 0.36, 1] as const}};

    return (
        <div className={classes.screen}>
            <aside className={classes.hero}>
                <button type='button' className={classes.brand} onClick={onHome} disabled={!onHome}
                        aria-label={onHome ? translate('login_home') : undefined}>
                    <img className={classes.brandLogo} src={logo} alt=''/>
                    <span>{translate('login_title')}</span>
                </button>
                <div className={classes.heroCopy}>
                    <h2 className={classes.heroTitle}>{translate('login_hero_title')}</h2>
                    <p className={classes.heroText}>{translate('login_hero_text')}</p>
                    <ul className={classes.heroPoints}>
                        {['login_hero_point1', 'login_hero_point2', 'login_hero_point3'].map((k) => (
                            <li key={k}>
                                <svg width='16' height='16' viewBox='0 0 16 16' aria-hidden='true'>
                                    <path d='M3.5 8.5 6.5 11.5 12.5 4.5' fill='none' stroke='currentColor' strokeWidth='1.6'
                                          strokeLinecap='round' strokeLinejoin='round'/>
                                </svg>
                                {translate(k)}
                            </li>
                        ))}
                    </ul>
                </div>
                <LoginHeroComponent/>
            </aside>

            <main className={classes.side}>
                <button type='button' className={classes.mobileBrand} onClick={onHome} disabled={!onHome}
                        aria-label={onHome ? translate('login_home') : undefined}>
                    <img className={classes.brandLogo} src={logo} alt=''/>
                    <span>{translate('login_title')}</span>
                </button>
                <section className={classes.card} aria-labelledby='login-title'>
                    {entry ? (
                        <div className={classes.tabs} role='tablist'>
                            {(['signin', 'signup'] as ILoginStep[]).map((s) => (
                                <button key={s} type='button' role='tab' data-step={s} aria-selected={step === s}
                                        className={classNames(classes.tab, {[classes.tabOn]: step === s})}
                                        onClick={handleTab} disabled={busy}>
                                    {translate(s === 'signin' ? 'login_to_signin' : 'login_to_signup')}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <button type='button' className={classes.back} onClick={handleBack} disabled={busy}>
                            <svg width='16' height='16' viewBox='0 0 16 16' aria-hidden='true'>
                                <path d='M10 3.5 5.5 8l4.5 4.5' fill='none' stroke='currentColor' strokeWidth='1.5'/>
                            </svg>
                            {translate('login_back')}
                        </button>
                    )}

                    <AnimatePresence mode='wait' initial={false}>
                        <motion.form key={step} className={classes.form} onSubmit={handleSubmit} noValidate {...motionProps}>
                            <header className={classes.head}>
                                <h1 id='login-title' className={classes.title}>{translate(titles[step][0])}</h1>
                                <p className={classes.text}>{translate(titles[step][1], {email: email.trim()})}</p>
                            </header>

                            {step === 'signup' && invite ? (
                                <div className={classNames(classes.invite, {[classes.inviteBad]: inviteBad})} role='status'>
                                    <span className={classes.inviteBadge}>VIP</span>
                                    <span>
                                        <b>{inviteOk ? (inviteInfo.data?.name || translate('login_invite_title')) : translate('login_invite_title')}</b>
                                        {translate(inviteBad ? 'login_invite_bad' : 'login_invite_text')}
                                    </span>
                                </div>
                            ) : null}

                            {notice && !error ? <div className={classes.notice} role='status'>{translate(notice)}</div> : null}
                            {error ? (
                                <div className={classes.error} role='alert'>{translate(`login_err_${error}`)}</div>
                            ) : null}

                            {step === 'signup' ? (
                                <label className={classes.field}>
                                    <span className={classes.label}>{translate('login_name')}</span>
                                    <Input size='large' value={name} autoComplete='name' placeholder={translate('login_name_placeholder')}
                                           status={fields.name ? 'error' : undefined} aria-invalid={!!fields.name}
                                           aria-describedby={fields.name ? 'login-name-err' : undefined} disabled={busy}
                                           onChange={(e) => setName(e.target.value)} autoFocus/>
                                    {fieldError('name')}
                                </label>
                            ) : null}
                            {step === 'signin' || step === 'signup' || step === 'forgot' ? emailField : null}
                            {step === 'signin' ? passwordField('login_password', 'current-password') : null}
                            {step === 'signup' ? passwordField('login_password', 'new-password') : null}

                            {step === 'verify' || step === 'reset' ? (
                                <div className={classes.field}>
                                    <span className={classes.label}>{translate('login_code')}</span>
                                    <CodeInputComponent value={code} onChange={setCode} label={translate('login_code')}
                                                        onComplete={step === 'verify' ? handleVerify : setCode}
                                                        invalid={error === 'bad_code' || error === 'code_expired'} disabled={busy}/>
                                    <button type='button' className={classes.link} onClick={handleResend}
                                            disabled={cooldown > 0 || resend.isLoading}>
                                        {cooldown > 0 ? translate('login_resend_in', {sec: String(cooldown)}) : translate('login_resend')}
                                    </button>
                                </div>
                            ) : null}
                            {step === 'reset' ? passwordField('login_new_password', 'new-password') : null}

                            {step === 'signup' ? (
                                <Checkbox className={classes.news} checked={news} onChange={handleNews} disabled={busy}>
                                    {translate('login_news')}
                                </Checkbox>
                            ) : null}

                            <Button type='primary' htmlType='submit' size='large' block loading={busy} className={classes.submit}>
                                {translate(submitKey[step])}
                            </Button>

                            {step === 'signup' ? <p className={classes.terms}>{translate('login_terms')}</p> : null}
                        </motion.form>
                    </AnimatePresence>

                    {/* Outside the form that is rebuilt on every tab: Google draws its button once, and it
                        only slides to its new place when the form above changes height. */}
                    {state.googleClientId ? (
                        <motion.div className={classNames(classes.googleBlock, {[classes.googleHidden]: !entry})}
                                    layout={reduce ? false : 'position'} transition={{duration: 0.25, ease: [0.22, 1, 0.36, 1]}}
                                    aria-hidden={!entry}>
                            <div className={classes.or}><span>{translate('login_or')}</span></div>
                            <GoogleButtonComponent clientId={state.googleClientId} onCredential={handleGoogle}
                                                   onError={handleGoogleError} locale={lang}/>
                        </motion.div>
                    ) : null}
                </section>
            </main>
        </div>
    );
}

export default LoginScreenComponent;
