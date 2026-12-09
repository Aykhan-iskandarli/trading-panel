import {IMascotReaction} from 'journal/store/store';
import {IMascotMood} from 'journal/core/shared/mascot/mascot';
import TradeModel from 'journal/pages/trades/models/trade.model';
import {ITradeOutcome} from 'journal/pages/trades/trades.d';
import {computeStats, currentStreak, dateKey} from './trade-stats';
import {formatMoney} from './format';

export const moodForOutcome: Record<ITradeOutcome, IMascotMood> = {
    win: 'happy',
    loss: 'sad',
    breakeven: 'neutral',
    pending: 'focus',
};

const messageForOutcome: Record<ITradeOutcome, string> = {
    win: 'mascot_win',
    loss: 'mascot_loss',
    breakeven: 'mascot_be',
    pending: 'mascot_pending',
};

export const reactionForTrade = (trade: TradeModel, previous: TradeModel[]): Omit<IMascotReaction, 'key'> => {
    const streak = currentStreak([trade, ...previous]);
    const params = {pnl: formatMoney(trade.pnl ?? 0), count: streak.count};

    if (trade.outcome === 'win' && streak.type === 'win' && streak.count >= 3) {
        return {mood: 'excited', messageKey: 'mascot_win_streak', params};
    }
    if (trade.outcome === 'loss' && streak.type === 'loss' && streak.count >= 3) {
        return {mood: 'worried', messageKey: 'mascot_loss_streak', params};
    }
    return {mood: moodForOutcome[trade.outcome], messageKey: messageForOutcome[trade.outcome], params};
};

// Dashboard-a girəndə xarakterin "əsas" əhvalı: bu günün nəticəsi, yoxdursa seriya.
export const dashboardMood = (trades: TradeModel[]): {mood: IMascotMood; messageKey: string; params?: Record<string, string | number>} => {
    if (!trades.length) {
        return {mood: 'idle', messageKey: 'mascot_empty'};
    }

    const today = dateKey(new Date());
    const todays = trades.filter((i) => i.openedAt && dateKey(i.openedAt) === today);
    const {streak} = computeStats(trades);

    if (streak.type === 'loss' && streak.count >= 3) {
        return {mood: 'worried', messageKey: 'mascot_loss_streak', params: {count: streak.count}};
    }
    if (streak.type === 'win' && streak.count >= 3) {
        return {mood: 'excited', messageKey: 'mascot_win_streak', params: {count: streak.count}};
    }
    if (todays.length) {
        const net = computeStats(todays).netPnl;
        if (net > 0) {
            return {mood: 'happy', messageKey: 'mascot_today_green', params: {pnl: formatMoney(net)}};
        }
        if (net < 0) {
            return {mood: 'sad', messageKey: 'mascot_today_red', params: {pnl: formatMoney(net)}};
        }
    }
    return {mood: 'idle', messageKey: 'mascot_ready'};
};
