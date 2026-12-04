import axios, {AxiosError} from 'axios';
import {errorToast} from '../shared/toast/toast';
import {environment} from './app.config';

// Shows a toast on errors. No auth in v1.
const axiosInstance = axios.create({
    baseURL: environment.apiMain,
});

axiosInstance.interceptors.response.use(
    (response) => response,
    (error: AxiosError<{detail?: string}>) => {
        const detail = error.response?.data?.detail;
        errorToast(typeof detail === 'string' ? detail : error.message);
        return Promise.reject(error);
    },
);

export default axiosInstance;
