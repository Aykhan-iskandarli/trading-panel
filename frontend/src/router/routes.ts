export enum Routes {
    default = '/',
    chart = '/chart',
    data = '/data',
}

export const goTo = (route: string, param: string | number) => {
    return route + '/' + param;
};
