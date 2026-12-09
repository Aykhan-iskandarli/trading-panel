import {useQuery} from 'react-query';
import AuthStateModel, {InviteModel} from './auth.model';
import AccessModel, {IFeature} from './access.model';
import {getAccess, getAuthMe, getInvite} from './auth.service';

export const AUTH_KEY = ['auth-me'];
export const ACCESS_KEY = ['access'];

export const useGetAuthMe = () => {
    return useQuery<AuthStateModel, Error>(AUTH_KEY, () => getAuthMe(), {
        staleTime: 5 * 60_000,
        retry: 1,
        refetchOnWindowFocus: false,
    });
};

export const useGetAccess = () => {
    return useQuery<AccessModel, Error>(ACCESS_KEY, () => getAccess(), {
        staleTime: 60_000,
        refetchInterval: 5 * 60_000,
        retry: 1,
        refetchOnWindowFocus: true,
    });
};

// The Mentorship perks (ZEN indicator, SMT partner lists): VIP and admins (with login off: everyone).
export const useIsVip = (): boolean => {
    const {data} = useGetAccess();
    return data?.role === 'vip' || data?.role === 'admin';
};

// Until the answer comes the feature counts as off (nothing flashes in and out).
export const useFeature = (feature: IFeature): boolean => {
    const {data} = useGetAccess();
    return !!data?.features.includes(feature);
};

// A Mentorship invite link (/join/<code>): is it still on and what is it called.
export const useGetInvite = (code: string | null) => {
    return useQuery<InviteModel, Error>(['auth-invite', code], () => getInvite(code ?? ''), {
        enabled: !!code,
        staleTime: Infinity,
        retry: false,
        refetchOnWindowFocus: false,
    });
};
