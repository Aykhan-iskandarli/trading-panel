import {useCallback} from 'react';
import {useStore} from 'journal/store/store.config';

const useLocalization = () => {
    const locale = useStore('locale');

    return useCallback(
        (key: string, params?: Record<string, string | number>): string => {
            let value: string = locale?.[key] ?? key;

            if (params) {
                for (const paramKey in params) {
                    value = value.replace(`{{${paramKey}}}`, String(params[paramKey]));
                }
            }

            return value;
        },
        [locale],
    );
};

export default useLocalization;
