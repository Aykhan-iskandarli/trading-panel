import {useMutation, useQueryClient} from 'react-query';
import {store} from 'journal/store/store.config';
import {setMascotReaction} from 'journal/store/store.reducer';
import {reactionForTrade} from 'journal/core/helpers/mascot';
import TradeModel from '../models/trade.model';
import {createTrade, deleteTrade, importTrades, updateTrade} from './trades.service';
import {ITradePayload, IUpdateTradeParams} from '../trades.d';

// Yadda saxlanandan sonra xarakter nəticəyə reaksiya verir (TP → sevinc, SL → kədər).
const react = (trade: TradeModel, previous: TradeModel[]) => {
    store.dispatch(setMascotReaction(reactionForTrade(trade, previous)));
};

export const useCreateTrade = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (post: ITradePayload) => {
            return createTrade(post);
        },
        onSuccess: (trade: TradeModel) => {
            react(trade, queryClient.getQueryData<TradeModel[]>('trades') ?? []);
            queryClient.invalidateQueries('trades');
        },
    });
};

export const useUpdateTrade = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({id, post}: IUpdateTradeParams) => {
            return updateTrade(id, post);
        },
        onSuccess: (trade: TradeModel) => {
            const previous = (queryClient.getQueryData<TradeModel[]>('trades') ?? []).filter((i) => i.id !== trade.id);
            react(trade, previous);
            queryClient.invalidateQueries('trades');
        },
    });
};

export const useDeleteTrade = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => {
            return deleteTrade(id);
        },
        onSuccess: () => {
            queryClient.invalidateQueries('trades');
        },
    });
};

export const useImportTrades = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (items: unknown[]) => {
            return importTrades(items);
        },
        onSuccess: () => {
            queryClient.invalidateQueries('trades');
        },
    });
};
