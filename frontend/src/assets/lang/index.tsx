import {useCallback} from 'react';
import {useStore} from 'store/store.config';
import {az} from './az';
import {en} from './en';
import {ru} from './ru';
import {tr} from './tr';
import {ILang, ITranslation} from './lang';

export const TRANSLATIONS: Record<ILang, ITranslation> = {az, en, ru, tr};

const useLocalization = () => {
    const lang = useStore('lang');

    return useCallback(
        (key: string, params?: Record<string, string | number>): string => {
            let value: string = TRANSLATIONS[lang]?.[key] ?? key;
            if (params) {
                for (const paramKey in params) {
                    value = value.replace(`{{${paramKey}}}`, String(params[paramKey]));
                }
            }
            return value;
        },
        [lang],
    );
};

export default useLocalization;
