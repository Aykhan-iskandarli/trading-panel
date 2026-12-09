import axiosSilentConfig from 'core/configs/axios-silent.config';
import {API} from 'core/configs/api.config';
import AuthStateModel, {AuthUserModel, InviteModel} from './auth.model';
import AccessModel, {IFeature} from './access.model';
import {IForgotBody, IGoogleBody, ILoginBody, IRegisterBody, IResendBody, IResetBody, IVerifyBody} from './auth';

export const getAuthMe = (): Promise<AuthStateModel> => {
    return axiosSilentConfig.get(API.authMe)
        .then((res) => new AuthStateModel(res.data));
};

export const loginWithPassword = (body: ILoginBody): Promise<AuthUserModel> => {
    return axiosSilentConfig.post(API.authLogin, body)
        .then((res) => new AuthUserModel(res.data?.user));
};

// Creates the account and emails a 6-digit code (nothing logged in yet: null). With email confirmation
// switched off on the server the session opens at once: the user comes back.
export const register = (body: IRegisterBody): Promise<AuthUserModel | null> => {
    return axiosSilentConfig.post(API.authRegister, body)
        .then((res) => (res.data?.user ? new AuthUserModel(res.data.user) : null));
};

// The emailed code confirms the address and opens the session.
export const verifyEmail = (body: IVerifyBody): Promise<AuthUserModel> => {
    return axiosSilentConfig.post(API.authVerify, body)
        .then((res) => new AuthUserModel(res.data?.user));
};

export const resendCode = (body: IResendBody): Promise<void> => {
    return axiosSilentConfig.post(API.authResend, body).then(() => undefined);
};

// Always answers OK (whether the email exists is not told), a code is emailed if it does.
export const forgotPassword = (body: IForgotBody): Promise<void> => {
    return axiosSilentConfig.post(API.authForgot, body).then(() => undefined);
};

export const resetPassword = (body: IResetBody): Promise<void> => {
    return axiosSilentConfig.post(API.authReset, body).then(() => undefined);
};

// Google Identity Services' ID token; the server checks it with Google.
export const loginWithGoogle = (body: IGoogleBody): Promise<AuthUserModel> => {
    return axiosSilentConfig.post(API.authGoogle, body)
        .then((res) => new AuthUserModel(res.data?.user));
};

export const getInvite = (code: string): Promise<InviteModel> => {
    return axiosSilentConfig.get(`${API.authInvite}/${encodeURIComponent(code)}`)
        .then((res) => new InviteModel(res.data));
};

export const getAccess = (): Promise<AccessModel> => {
    return axiosSilentConfig.get(API.access)
        .then((res) => new AccessModel(res.data));
};

// Admins only: the features members may open.
export const saveMemberFeatures = (features: IFeature[]): Promise<AccessModel> => {
    return axiosSilentConfig.put(API.access, {member_features: features})
        .then((res) => new AccessModel(res.data));
};

export const logout = (): Promise<void> => {
    return axiosSilentConfig.post(API.authLogout).then(() => undefined);
};
