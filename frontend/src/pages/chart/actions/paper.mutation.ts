import {useMutation, useQueryClient} from 'react-query';
import {isAxiosError} from 'axios';
import {errorToast} from 'core/shared/toast/toast';
import useLocalization from 'assets/lang';
import PaperAccountModel, {IPaperAccountName} from '../models/paper-account.model';
import {IPaperBracket, IPaperOrderEdit, IPaperOrderRequest, IPaperReset} from '../chart';
import {paperKey} from './paper.query';
import {
    cancelPaperOrder,
    closePaperPosition,
    editPaperOrder,
    editPaperPosition,
    placePaperOrder,
    resetPaperAccount,
    setPaperReplayClock,
} from './paper.service';

// The server's English reasons -> the user's language.
const REASONS: [string, string][] = [
    ['TP must', 'paper_err_tp'],
    ['SL must', 'paper_err_sl'],
    ['no current price', 'paper_err_price'],
    ['start a bar replay', 'paper_err_replay'],
    ['needs a price', 'paper_err_need_price'],
    ['no such', 'paper_err_gone'],
];

type IAction =
    | {kind: 'order'; order: IPaperOrderRequest}
    | {kind: 'editOrder'; id: string; edit: IPaperOrderEdit}
    | {kind: 'cancelOrder'; id: string}
    | {kind: 'editPosition'; id: string; bracket: IPaperBracket}
    | {kind: 'close'; id: string}
    | {kind: 'reset'; body: IPaperReset};

const run = (account: IPaperAccountName, a: IAction): Promise<PaperAccountModel> => {
    switch (a.kind) {
        case 'order':
            return placePaperOrder(account, a.order);
        case 'editOrder':
            return editPaperOrder(account, a.id, a.edit);
        case 'cancelOrder':
            return cancelPaperOrder(account, a.id);
        case 'editPosition':
            return editPaperPosition(account, a.id, a.bracket);
        case 'close':
            return closePaperPosition(account, a.id);
        default:
            return resetPaperAccount(account, a.body);
    }
};

// Every change of a paper account: the answer is the whole account, put straight into the cache.
export const usePaperAction = (account: IPaperAccountName) => {
    const queryClient = useQueryClient();
    const translate = useLocalization();
    return useMutation<PaperAccountModel, unknown, IAction>((a) => run(account, a), {
        onSuccess: (data) => {
            queryClient.setQueryData(paperKey(account), data);
        },
        onError: (error) => {
            const detail = isAxiosError(error) ? error.response?.data?.detail : null;
            const text = typeof detail === 'string' ? detail : String((error as Error)?.message ?? error);
            const key = REASONS.find(([needle]) => text.includes(needle))?.[1];
            errorToast(key ? translate(key) : text);
        },
    });
};

export const usePaperReplayClock = () => {
    const queryClient = useQueryClient();
    return useMutation<PaperAccountModel, unknown, {t: number; start: boolean}>(
        ({t, start}) => setPaperReplayClock(t, start),
        {
            onSuccess: (data) => {
                queryClient.setQueryData(paperKey('replay'), data);
            },
        },
    );
};
