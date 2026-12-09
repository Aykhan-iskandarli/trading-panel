// The first-visit tour is shown once per browser.
const KEY = 'zen.tourDone';

export const readTourDone = (): boolean => {
    try {
        return localStorage.getItem(KEY) === '1';
    } catch {
        return true;
    }
};

export const saveTourDone = (): void => {
    try {
        localStorage.setItem(KEY, '1');
    } catch {
        // private mode: shown again next time
    }
};
