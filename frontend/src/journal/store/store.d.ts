import {ILang, ITranslation} from 'journal/assets/lang/lang';
import {IMascotGender, IMascotMood} from 'journal/core/shared/mascot/mascot';

export interface ILanguages {
    id: number;
    key: ILang;
    value: string;
}

export interface IProfile {
    name: string;
    gender: IMascotGender;
}

// Xarakterin bir dəfəlik reaksiyası (trade yadda saxlananda və s.).
// `key` hər dəfə dəyişir ki, eyni mood ardıcıl gələndə də animasiya yenidən oynasın.
export interface IMascotReaction {
    mood: IMascotMood;
    messageKey: string;
    params?: Record<string, string | number>;
    key: number;
}

export interface IState {
    loader: boolean;
    locale: ITranslation;
    languages: ILanguages[];
    leftMenu: boolean;
    mobileMenuOpen: boolean;
    profile: IProfile | null;
    mascotReaction: IMascotReaction | null;
    monthlyTarget: number | null;
    milestones: string[];
    lastDaySummary: string | null;
}
