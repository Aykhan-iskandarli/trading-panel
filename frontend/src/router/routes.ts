export enum Routes {
    default = '/',
    chart = '/chart',
}

export const goTo = (route: string, param: string | number) => {
    return route + '/' + param;
};
