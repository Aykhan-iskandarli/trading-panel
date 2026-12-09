export type ITradePosition = 'long' | 'short';

export type ITradeOutcome = 'win' | 'loss' | 'breakeven' | 'pending';

export type ITradeAccountType = 'real' | 'funded';

export type ITradePreState = 'fomo' | 'risky' | 'calm' | 'cautious' | 'confident';

export type ITradePostEmotion = 'regret' | 'angry' | 'neutral' | 'satisfied' | 'excellent';

export interface ITrade {
    id: string;
    instrument: string | null;
    openedAt: string | null;
    position: ITradePosition | null;
    accountType: ITradeAccountType;
    fundName: string | null;
    fundSize: number | null;
    entry: number | null;
    stopLoss: number | null;
    takeProfit: number | null;
    outcome: ITradeOutcome;
    pnl: number | null;
    setupType: string | null;
    entryTimeframe: string | null;
    tsMb: boolean;
    entryModel: string | null;
    confirmations: string[];
    screenshot: string | null;
    preTradeState: ITradePreState | null;
    postTradeEmotion: ITradePostEmotion | null;
    notes: string | null;
    createdAt: string | null;
}

export type ITradePayload = Omit<ITrade, 'id' | 'createdAt'>;

export interface ITradeFilter {
    outcome: ITradeOutcome | 'all';
    accountType: ITradeAccountType | 'all';
    search: string;
}

export interface IUpdateTradeParams {
    id: string;
    post: ITradePayload;
}
