import {
    ITradeAccountType,
    ITradeOutcome,
    ITradePosition,
    ITradePostEmotion,
    ITradePreState,
} from './trades.d';

export const instrumentOptions = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'NAS100', 'US30', 'SPX500', 'GER40', 'BTCUSD', 'ETHUSD'];

// Jarvis-dəki modellər. Yeni model əlavə etmək üçün bu siyahıya yaz.
export const setupOptions = ['1H CRT', '5AM CRT', '9AM CRT'];

// Təsdiqlər — seçilmə sırası "ardıcıllıq" kimi saxlanılır.
export const confirmationOptions = ['SD', 'SMT-F', 'SSMT'];

export const fundSizes = [5000, 10000, 25000, 50000, 100000, 200000];

export const timeframeOptions = ['1m', '3m', '5m', '15m', '1H', '4H'];

export const positions: ITradePosition[] = ['long', 'short'];

export const accountTypes: ITradeAccountType[] = ['real', 'funded'];

export const outcomes: ITradeOutcome[] = ['win', 'loss', 'breakeven', 'pending'];

export const preStates: ITradePreState[] = ['fomo', 'risky', 'calm', 'cautious', 'confident'];

export const postEmotions: ITradePostEmotion[] = ['regret', 'angry', 'neutral', 'satisfied', 'excellent'];

// Psixologiya chip-lərinin rəngi: "sağlam" vəziyyət yaşıl, riskli qırmızı.
export const preStateTone: Record<ITradePreState, 'profit' | 'loss' | 'neutral'> = {
    fomo: 'loss',
    risky: 'loss',
    calm: 'profit',
    cautious: 'neutral',
    confident: 'profit',
};

export const postEmotionTone: Record<ITradePostEmotion, 'profit' | 'loss' | 'neutral'> = {
    regret: 'loss',
    angry: 'loss',
    neutral: 'neutral',
    satisfied: 'profit',
    excellent: 'profit',
};

export const outcomeLabelKey: Record<ITradeOutcome, string> = {
    win: 'outcome_win',
    loss: 'outcome_loss',
    breakeven: 'outcome_breakeven',
    pending: 'outcome_pending',
};
