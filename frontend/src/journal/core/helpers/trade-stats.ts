import TradeModel from 'journal/pages/trades/models/trade.model';
import {IDayResult, IEquityPoint, IGroupResult, ITradeStats, ITradeStreak} from './helpers.d';

const pnlOf = (trade: TradeModel): number => trade.pnl ?? 0;

const timeOf = (trade: TradeModel): string => trade.openedAt ?? trade.createdAt ?? '';

const isClosed = (trade: TradeModel): boolean => trade.outcome !== 'pending';

// Lokal saat qurşağında YYYY-MM-DD — təqvim günü UTC-yə görə sürüşməsin.
export const dateKey = (value: string | Date): string => {
    const date = value instanceof Date ? value : new Date(value);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const plannedRR = (trade: TradeModel): number | null => {
    const {entry, stopLoss, takeProfit} = trade;
    if (entry === null || stopLoss === null || takeProfit === null || entry === stopLoss) {
        return null;
    }
    return Math.abs(takeProfit - entry) / Math.abs(entry - stopLoss);
};

const winRateOf = (wins: number, losses: number): number =>
    wins + losses === 0 ? 0 : (wins / (wins + losses)) * 100;

// Ən son bağlanmış trade-dən geriyə: neçə ardıcıl win və ya loss. BE seriyanı qırır.
export const currentStreak = (trades: TradeModel[]): ITradeStreak => {
    const closed = trades.filter(isClosed).sort((a, b) => timeOf(b).localeCompare(timeOf(a)));
    const first = closed[0];
    if (!first || first.outcome === 'breakeven') {
        return {type: null, count: 0};
    }
    let count = 0;
    for (const trade of closed) {
        if (trade.outcome !== first.outcome) {
            break;
        }
        count++;
    }
    return {type: first.outcome as 'win' | 'loss', count};
};

export const computeStats = (trades: TradeModel[]): ITradeStats => {
    const closed = trades.filter(isClosed);
    const wins = closed.filter((i) => i.outcome === 'win');
    const losses = closed.filter((i) => i.outcome === 'loss');
    const grossProfit = wins.reduce((sum, i) => sum + pnlOf(i), 0);
    const grossLoss = losses.reduce((sum, i) => sum + pnlOf(i), 0);
    const rrs = trades.map(plannedRR).filter((i): i is number => i !== null);
    const sortedByPnl = [...closed].sort((a, b) => pnlOf(b) - pnlOf(a));

    return {
        total: trades.length,
        closed: closed.length,
        wins: wins.length,
        losses: losses.length,
        breakeven: closed.filter((i) => i.outcome === 'breakeven').length,
        pending: trades.length - closed.length,
        winRate: winRateOf(wins.length, losses.length),
        netPnl: closed.reduce((sum, i) => sum + pnlOf(i), 0),
        grossProfit,
        grossLoss,
        profitFactor: grossLoss === 0 ? null : grossProfit / Math.abs(grossLoss),
        avgWin: wins.length ? grossProfit / wins.length : 0,
        avgLoss: losses.length ? grossLoss / losses.length : 0,
        avgRR: rrs.length ? rrs.reduce((sum, i) => sum + i, 0) / rrs.length : null,
        best: sortedByPnl[0] ?? null,
        worst: sortedByPnl[sortedByPnl.length - 1] ?? null,
        streak: currentStreak(trades),
    };
};

export const equitySeries = (trades: TradeModel[]): IEquityPoint[] => {
    const closed = trades.filter(isClosed).sort((a, b) => timeOf(a).localeCompare(timeOf(b)));
    let value = 0;
    const points: IEquityPoint[] = [{date: closed[0] ? timeOf(closed[0]) : '', value: 0, trade: null}];
    for (const trade of closed) {
        value += pnlOf(trade);
        points.push({date: timeOf(trade), value, trade});
    }
    return points;
};

export const dailyResults = (trades: TradeModel[]): Record<string, IDayResult> => {
    const days: Record<string, IDayResult> = {};
    for (const trade of trades) {
        const time = timeOf(trade);
        if (!time) {
            continue;
        }
        const key = dateKey(time);
        const day = days[key] ?? {pnl: 0, count: 0, wins: 0, losses: 0};
        day.count++;
        if (isClosed(trade)) {
            day.pnl += pnlOf(trade);
        }
        if (trade.outcome === 'win') {
            day.wins++;
        }
        if (trade.outcome === 'loss') {
            day.losses++;
        }
        days[key] = day;
    }
    return days;
};

export const groupResults = (trades: TradeModel[], keyFn: (trade: TradeModel) => string | null): IGroupResult[] => {
    const groups: Record<string, TradeModel[]> = {};
    for (const trade of trades.filter(isClosed)) {
        const key = keyFn(trade);
        if (!key) {
            continue;
        }
        groups[key] = [...(groups[key] ?? []), trade];
    }
    return Object.entries(groups)
        .map(([key, items]) => ({
            key,
            count: items.length,
            winRate: winRateOf(
                items.filter((i) => i.outcome === 'win').length,
                items.filter((i) => i.outcome === 'loss').length,
            ),
            pnl: items.reduce((sum, i) => sum + pnlOf(i), 0),
        }))
        .sort((a, b) => b.count - a.count);
};
