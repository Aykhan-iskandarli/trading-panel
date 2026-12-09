export enum Routes {
    default = '/',
    chart = '/chart',
    data = '/data',
    journal = '/journal',
}

export const goTo = (route: string, param: string | number) => {
    return route + '/' + param;
};
