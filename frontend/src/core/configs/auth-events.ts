import {isAxiosError} from 'axios';

// The session is gone or the user left the group: the auth gate asks /api/auth/me again.
export const AUTH_EVENT = 'zen:auth-changed';
const AUTH_DETAILS = ['auth_required', 'not_member', 'auth_not_configured'];

export const authFailed = (error: unknown): boolean => {
    if (!isAxiosError(error)) {
        return false;
    }
    const detail = (error.response?.data as {detail?: unknown} | undefined)?.detail;
    const failed = typeof detail === 'string' && AUTH_DETAILS.includes(detail) && !error.config?.url?.includes('/api/auth/');
    if (failed) {
        window.dispatchEvent(new Event(AUTH_EVENT));
    }
    return failed;
};
