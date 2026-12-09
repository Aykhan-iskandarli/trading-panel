import {ReactNode} from 'react';
import AuthStateModel from 'core/auth/auth.model';

export interface IAuthGate {
    children: ReactNode;
}

export interface ILoginScreen {
    state: AuthStateModel | null;      // null: the server did not answer
    onRetry: () => void;
    initialStep?: ILoginStep;
    onHome?: () => void;               // back to the welcome page
}

export type ILoginStep = 'signin' | 'signup' | 'verify' | 'forgot' | 'reset';

export interface ICodeInput {
    value: string;
    onChange: (value: string) => void;
    onComplete: (code: string) => void;
    invalid?: boolean;
    disabled?: boolean;
    label: string;
}

export interface IGoogleButton {
    clientId: string;
    onCredential: (credential: string) => void;
    onError: () => void;
    locale: string;
}

export interface IWelcome {
    onChoose: (plan: 'free') => void;
    onSignin: () => void;
}

export interface IWelcomeWhy {
    reduce: boolean;
}

export interface IVisual {
    reduce: boolean;
}

export interface ICountUp {
    to: number;
    prefix?: string;
    suffix?: string;
    reduce: boolean;
}

export interface IWelcomePlans {
    reduce: boolean;
    onFree: () => void;
}
