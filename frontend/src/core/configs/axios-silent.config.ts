import axios from 'axios';
import {environment} from './app.config';
import {authFailed} from './auth-events';

// No toast: the caller shows the error inline (chart panels show their own empty / error states).
const axiosSilentConfig = axios.create({
    baseURL: environment.apiMain,
});

axiosSilentConfig.interceptors.response.use(
    (response) => response,
    (error) => {
        authFailed(error);
        return Promise.reject(error);
    },
);

export default axiosSilentConfig;
