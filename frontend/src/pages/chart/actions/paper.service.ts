import axiosSilentConfig from 'core/configs/axios-silent.config';
import {API} from 'core/configs/api.config';
import PaperAccountModel, {IPaperAccountName} from '../models/paper-account.model';
import {IPaperBracket, IPaperOrderEdit, IPaperOrderRequest, IPaperReset} from '../chart';

const url = (account: IPaperAccountName, path = '') => `${API.paper}/${account}${path}`;
const model = (res: {data: unknown}) => new PaperAccountModel(res.data);

// GET — the account with live prices / open PnL (the live one first catches up on missed bars)
export const getPaperAccount = (account: IPaperAccountName): Promise<PaperAccountModel> => {
    return axiosSilentConfig.get(url(account)).then(model);
};

// POST — a new order (market orders come back as a position)
export const placePaperOrder = (account: IPaperAccountName, order: IPaperOrderRequest): Promise<PaperAccountModel> => {
    return axiosSilentConfig.post(url(account, '/orders'), order).then(model);
};

export const editPaperOrder = (account: IPaperAccountName, id: string, edit: IPaperOrderEdit): Promise<PaperAccountModel> => {
    return axiosSilentConfig.patch(url(account, `/orders/${id}`), edit).then(model);
};

export const cancelPaperOrder = (account: IPaperAccountName, id: string): Promise<PaperAccountModel> => {
    return axiosSilentConfig.delete(url(account, `/orders/${id}`)).then(model);
};

export const editPaperPosition = (account: IPaperAccountName, id: string, bracket: IPaperBracket): Promise<PaperAccountModel> => {
    return axiosSilentConfig.patch(url(account, `/positions/${id}`), bracket).then(model);
};

export const closePaperPosition = (account: IPaperAccountName, id: string): Promise<PaperAccountModel> => {
    return axiosSilentConfig.post(url(account, `/positions/${id}/close`)).then(model);
};

export const resetPaperAccount = (account: IPaperAccountName, body: IPaperReset): Promise<PaperAccountModel> => {
    return axiosSilentConfig.post(url(account, '/reset'), body).then(model);
};

// POST — the bar replay moved (start: a new replay session from t)
export const setPaperReplayClock = (t: number, start: boolean): Promise<PaperAccountModel> => {
    return axiosSilentConfig.post(`${API.paper}/replay/clock`, {t, start}).then(model);
};

export interface IPaperPrice {
    price: number | null;
    tradable: boolean;
}

// GET — the price an order ticket starts from (replay: the last close before the replay clock)
export const getPaperPrice = (account: IPaperAccountName, instrument: string): Promise<IPaperPrice> => {
    return axiosSilentConfig.get(url(account, '/price'), {params: {instrument}})
        .then((res) => ({price: res.data?.price ?? null, tradable: res.data?.tradable ?? false}));
};
