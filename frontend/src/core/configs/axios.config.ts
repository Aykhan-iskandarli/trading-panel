import axios, {AxiosError} from 'axios';
import {errorToast} from '../shared/toast/toast';
import {environment} from './app.config';
import {authFailed} from './auth-events';

// Shows a toast on errors (not for "log in again": the login screen takes over then).
const axiosInstance = axios.create({
    baseURL: environment.apiMain,
});

axiosInstance.interceptors.response.use(
    (response) => response,
    (error: AxiosError<{detail?: string}>) => {
        const detail = error.response?.data?.detail;
        if (authFailed(error)) {
            return Promise.reject(error);
        }
        errorToast(typeof detail === 'string' ? detail : error.message);
        return Promise.reject(error);
    },
);

export default axiosInstance;
