import {PaperTradeModel} from '../models/paper-account.model';

// Price with as many decimals as the market quotes it (gold 2-3, silver 3-5, FX 5).
export const priceDigits = (price: number): number => (price >= 1000 ? 2 : price >= 10 ? 3 : 5);
export const fmtPrice = (price: number | null | undefined): string => (price === null || price === undefined
    ? '—'
    : price.toLocaleString('en-US', {minimumFractionDigits: priceDigits(price), maximumFractionDigits: priceDigits(price)}));
export const fmtMoney = (v: number | null | undefined, signed = false): string => {
    if (v === null || v === undefined) {
        return '—';
    }
    const text = Math.abs(v).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    return `${v < 0 ? '−' : signed && v > 0 ? '+' : ''}${text}`;
};
export const fmtQty = (v: number): string => v.toLocaleString('en-US', {maximumFractionDigits: v >= 100 ? 0 : 4});
// Default SL distance: 1.5 x the average range of the last 14 bars on the chart (TP is 2 x that).
export const bracketDistance = (bars: {high: number; low: number; close: number}[]): number => {
    const last = bars.slice(-14);
    if (!last.length) {
        return 0;
    }
    const avg = last.reduce((a, b) => a + (b.high - b.low), 0) / last.length;
    return avg > 0 ? avg * 1.5 : last[last.length - 1].close * 0.002;
};

// Order size per symbol: 1 contract where a lot is small (indices, micro futures, crypto),
// 0.1 lot where it is big (gold 100 oz, FX 100k). The last size used on a symbol is remembered.
const QTY_KEY = 'zen.paperQtys';
export const defaultQty = (lotSize: number): number => (lotSize <= 10 ? 1 : 0.1);
export const qtyStep = (lotSize: number): number => (lotSize <= 10 ? 1 : 0.1);
const readQtys = (): Record<string, number> => {
    try {
        return JSON.parse(localStorage.getItem(QTY_KEY) ?? '{}') ?? {};
    } catch {
        return {};
    }
};
export const readPaperQty = (instrument: string, lotSize: number): number => {
    const v = readQtys()[instrument];
    return typeof v === 'number' && v > 0 ? v : defaultQty(lotSize);
};
export const savePaperQty = (instrument: string, qty: number): void =>
    localStorage.setItem(QTY_KEY, JSON.stringify({...readQtys(), [instrument]: qty}));

export const symbolName = (instrument: string): string => instrument.replace('_', '');

export interface IPaperStats {
    trades: number;
    wins: number;
    winRate: number | null;         // 0..1
    net: number;
    grossWin: number;
    grossLoss: number;              // negative
    profitFactor: number | null;
    avgWin: number | null;
    avgLoss: number | null;
    avgR: number | null;
    best: number | null;
    worst: number | null;
    maxDrawdown: number;            // money, positive
    curve: number[];                // balance after each trade, oldest first (starts with the initial)
}

// Journal numbers from the closed trades (history is newest first).
export const paperStats = (history: PaperTradeModel[], initial: number): IPaperStats => {
    const trades = [...history].reverse();
    const wins = trades.filter((t) => t.pnl > 0);
    const losses = trades.filter((t) => t.pnl <= 0);
    const grossWin = wins.reduce((a, t) => a + t.pnl, 0);
    const grossLoss = losses.reduce((a, t) => a + t.pnl, 0);
    const rs = trades.map((t) => t.r).filter((r): r is number => r !== null);
    const curve = [initial];
    let peak = initial;
    let maxDrawdown = 0;
    for (const t of trades) {
        const next = curve[curve.length - 1] + t.pnl;
        curve.push(next);
        peak = Math.max(peak, next);
        maxDrawdown = Math.max(maxDrawdown, peak - next);
    }
    const pnls = trades.map((t) => t.pnl);
    return {
        trades: trades.length,
        wins: wins.length,
        winRate: trades.length ? wins.length / trades.length : null,
        net: grossWin + grossLoss,
        grossWin,
        grossLoss,
        profitFactor: grossLoss < 0 ? grossWin / -grossLoss : null,
        avgWin: wins.length ? grossWin / wins.length : null,
        avgLoss: losses.length ? grossLoss / losses.length : null,
        avgR: rs.length ? rs.reduce((a, r) => a + r, 0) / rs.length : null,
        best: pnls.length ? Math.max(...pnls) : null,
        worst: pnls.length ? Math.min(...pnls) : null,
        maxDrawdown,
        curve,
    };
};

// Limit or stop for an entry away from the market (a buy below the price waits as a limit).
export const pendingType = (side: 'buy' | 'sell', entry: number, market: number): 'limit' | 'stop' =>
    ((side === 'buy') === (entry < market) ? 'limit' : 'stop');

// The sizes offered under the quantity field.
export const qtyPresets = (lotSize: number): number[] => (lotSize <= 10
    ? [1, 2, 3, 5, 10, 15, 20, 25, 50, 100]
    : [0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 1, 2, 5]);

// Right-click orders: through the ticket (confirm first, the default) or placed at once.
const INSTANT_KEY = 'zen.paperInstant';
export const readInstantOrders = (): boolean => localStorage.getItem(INSTANT_KEY) === '1';
export const saveInstantOrders = (on: boolean): void => localStorage.setItem(INSTANT_KEY, on ? '1' : '0');
