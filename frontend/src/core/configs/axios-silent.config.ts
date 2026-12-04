import axios from 'axios';
import {environment} from './app.config';

// No toast: the caller shows the error inline (chart panels show their own empty / error states).
const axiosSilentConfig = axios.create({
    baseURL: environment.apiMain,
});

export default axiosSilentConfig;
