import TradeModel from 'journal/pages/trades/models/trade.model';
import {dateKey} from './trade-stats';

interface IMilestone {
    id: string;
    reached: (trades: TradeModel[]) => boolean;
}

// Nadir anlar — ayda bir-iki dəfə. Sıra vacibdir: eyni anda bir neçəsi qazanılsa
// yalnız siyahıda ən sonuncusu (ən "böyüyü") göstərilir.
export const milestones: IMilestone[] = [
    {id: 'trades_10', reached: (trades) => trades.length >= 10},
    {id: 'days_30', reached: (trades) => new Set(trades.filter((i) => i.openedAt).map((i) => dateKey(i.openedAt!))).size >= 30},
    {id: 'trades_50', reached: (trades) => trades.length >= 50},
    {id: 'funded_100k', reached: (trades) => trades.some((i) => i.accountType === 'funded' && (i.fundSize ?? 0) >= 100000)},
    {id: 'trades_100', reached: (trades) => trades.length >= 100},
];

export const reachedMilestones = (trades: TradeModel[]): string[] =>
    milestones.filter((item) => item.reached(trades)).map((item) => item.id);
