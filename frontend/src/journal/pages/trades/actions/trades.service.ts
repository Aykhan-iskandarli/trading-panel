import {localDb} from 'journal/core/helpers/local-db';
import TradeModel from '../models/trade.model';
import {ITradePayload} from '../trades.d';

const collection = 'trades';

// Nəticə P&L-in işarəsini müəyyən edir: istifadəçi məbləği müsbət yazır,
// "loss" seçilibsə mənfiyə çevrilir. Belə səhv işarə ilə yanlış statistika yaranmır.
const normalize = (post: ITradePayload): ITradePayload => {
    if (post.pnl === null) {
        return post;
    }
    const amount = Math.abs(post.pnl);
    switch (post.outcome) {
        case 'win':
            return {...post, pnl: amount};
        case 'loss':
            return {...post, pnl: -amount};
        default:
            return post;
    }
};

const byOpenedAtDesc = (a: TradeModel, b: TradeModel) =>
    (b.openedAt ?? b.createdAt ?? '').localeCompare(a.openedAt ?? a.createdAt ?? '');

export const getTrades = (): Promise<TradeModel[]> => {
    return localDb.list(collection)
        .then((res) => res.map((i) => new TradeModel(i)).sort(byOpenedAtDesc));
};

export const createTrade = (post: ITradePayload): Promise<TradeModel> => {
    return localDb.insert(collection, normalize(post))
        .then((res) => new TradeModel(res));
};

export const updateTrade = (id: string, post: ITradePayload): Promise<TradeModel> => {
    return localDb.update<ITradePayload & {id: string}>(collection, id, normalize(post))
        .then((res) => new TradeModel(res));
};

export const deleteTrade = (id: string): Promise<void> => {
    return localDb.remove(collection, id);
};

export const importTrades = (items: unknown[]): Promise<number> => {
    const trades = items.map((i) => new TradeModel(i)).filter((i) => !!i.id);
    return localDb.replaceAll(collection, trades)
        .then(() => trades.length);
};
