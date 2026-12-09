import {useMutation, useQueryClient} from 'react-query';
import {AuthUserModel} from './auth.model';
import {
    forgotPassword, loginWithGoogle, loginWithPassword, logout, register, resendCode, resetPassword,
    saveMemberFeatures, verifyEmail,
} from './auth.service';
import {ACCESS_KEY, AUTH_KEY} from './auth.query';
import AccessModel, {IFeature} from './access.model';
import {IForgotBody, IGoogleBody, ILoginBody, IRegisterBody, IResendBody, IResetBody, IVerifyBody} from './auth';

// A login that opens a session: /me is read again and the gate lets the app in.
const useSessionMutation = <T, >(fn: (body: T) => Promise<AuthUserModel>) => {
    const queryClient = useQueryClient();
    return useMutation<AuthUserModel, unknown, T>(fn, {
        onSuccess: () => {
            queryClient.invalidateQueries(AUTH_KEY);
        },
    });
};

export const usePasswordLogin = () => useSessionMutation<ILoginBody>(loginWithPassword);
export const useVerifyEmail = () => useSessionMutation<IVerifyBody>(verifyEmail);
export const useGoogleLogin = () => useSessionMutation<IGoogleBody>(loginWithGoogle);

export const useRegister = () => {
    const queryClient = useQueryClient();
    return useMutation<AuthUserModel | null, unknown, IRegisterBody>(register, {
        onSuccess: (user) => {
            if (user) {
                queryClient.invalidateQueries(AUTH_KEY);
            }
        },
    });
};
export const useResendCode = () => useMutation<void, unknown, IResendBody>(resendCode);
export const useForgotPassword = () => useMutation<void, unknown, IForgotBody>(forgotPassword);
export const useResetPassword = () => useMutation<void, unknown, IResetBody>(resetPassword);

// Everything cached belongs to the user who leaves: dropped, then /me says "log in".
export const useLogout = () => {
    const queryClient = useQueryClient();
    return useMutation<void, unknown, void>(() => logout(), {
        onSuccess: () => {
            queryClient.clear();
            queryClient.invalidateQueries(AUTH_KEY);
        },
    });
};

export const useSaveMemberFeatures = () => {
    const queryClient = useQueryClient();
    return useMutation<AccessModel, unknown, IFeature[]>((features) => saveMemberFeatures(features), {
        onSuccess: (data) => {
            queryClient.setQueryData(ACCESS_KEY, data);
        },
    });
};
