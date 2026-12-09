export interface ILoginBody {
    email: string;
    password: string;
}

export interface IRegisterBody {
    email: string;
    password: string;
    name: string;
    news: boolean;              // agreed to news / offers by email
    invite: string | null;      // a Mentorship invite code: the account becomes VIP
    lang: string;               // the language of the emailed code
}

export interface IVerifyBody {
    email: string;
    code: string;
}

export interface IResendBody {
    email: string;
    purpose: 'verify' | 'reset';
    lang: string;
}

export interface IForgotBody {
    email: string;
    lang: string;
}

export interface IResetBody {
    email: string;
    code: string;
    password: string;
}

export interface IGoogleBody {
    credential: string;
    news: boolean;
    invite: string | null;
}
