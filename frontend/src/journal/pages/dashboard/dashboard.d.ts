import {ReactNode} from 'react';
import TradeModel from 'journal/pages/trades/models/trade.model';
import {IEquityPoint, IGroupResult, ITradeStats} from 'journal/core/helpers/helpers';
import {IMascotGender} from 'journal/core/shared/mascot/mascot';

export interface IDashboardHero {
    trades: TradeModel[];
    stats: ITradeStats;
    onAddTrade: () => void;
}

export type IEquityView = 'mountain' | 'curve';

export interface IEquityCurve {
    points: IEquityPoint[];
    monthlyTarget: number | null;
    monthStartEquity: number;
}

export interface IEquityMountain {
    points: IEquityPoint[];
    gender: IMascotGender;
    targetEquity: number | null;
}

export interface IDaySummary {
    open: boolean;
    trades: TradeModel[];
    gender: IMascotGender;
    onClose: () => void;
}

export interface IRecentTrades {
    trades: TradeModel[];
}

export interface IPerformanceBars {
    title: string;
    hint?: string;
    icon: ReactNode;
    items: IGroupResult[];
    labelOf: (key: string) => string;
    delay?: number;
}
