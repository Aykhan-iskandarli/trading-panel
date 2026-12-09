import TradeModel from 'journal/pages/trades/models/trade.model';

export interface ITradeStreak {
    type: 'win' | 'loss' | null;
    count: number;
}

export interface ITradeStats {
    total: number;
    closed: number;
    wins: number;
    losses: number;
    breakeven: number;
    pending: number;
    winRate: number;
    netPnl: number;
    grossProfit: number;
    grossLoss: number;
    profitFactor: number | null;
    avgWin: number;
    avgLoss: number;
    avgRR: number | null;
    best: TradeModel | null;
    worst: TradeModel | null;
    streak: ITradeStreak;
}

export interface IEquityPoint {
    date: string;
    value: number;
    trade: TradeModel | null;
}

export interface IDayResult {
    pnl: number;
    count: number;
    wins: number;
    losses: number;
}

export interface IGroupResult {
    key: string;
    count: number;
    winRate: number;
    pnl: number;
}
