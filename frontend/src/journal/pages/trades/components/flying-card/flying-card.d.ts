import TradeModel from '../../models/trade.model';

export interface IFlyingCard {
    trade: TradeModel;
    onLanded: () => void;
}
