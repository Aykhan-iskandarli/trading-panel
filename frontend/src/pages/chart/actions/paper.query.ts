import {useQuery} from 'react-query';
import PaperAccountModel, {IPaperAccountName} from '../models/paper-account.model';
import {getPaperAccount, getPaperPrice, IPaperPrice} from './paper.service';

export const paperKey = (account: IPaperAccountName) => ['paper', account];

// Polled every second: open PnL moves with the price and the engine fills orders meanwhile.
export const useGetPaperAccount = (account: IPaperAccountName, enabled = true) => {
    return useQuery<PaperAccountModel, Error>(paperKey(account), () => getPaperAccount(account), {
        enabled,
        refetchInterval: enabled ? 1000 : false,
        keepPreviousData: true,
        retry: false,
        refetchOnWindowFocus: false,
    });
};

// The ticket's current price, while the ticket is open.
export const useGetPaperPrice = (account: IPaperAccountName, instrument: string | null) => {
    return useQuery<IPaperPrice, Error>(['paper-price', account, instrument], () => getPaperPrice(account, instrument ?? ''), {
        enabled: !!instrument,
        refetchInterval: instrument ? 1000 : false,
        keepPreviousData: true,
        retry: false,
        refetchOnWindowFocus: false,
    });
};
