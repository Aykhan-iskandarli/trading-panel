import {Dayjs} from 'dayjs';
import TradeModel from '../../models/trade.model';
import {ITradePayload} from '../../trades.d';

export interface ITradeForm {
    open: boolean;
    trade: TradeModel | null;
    onClose: () => void;
    onSaved?: (trade: TradeModel) => void;
}

export interface ITradeFormValues extends Omit<ITradePayload, 'openedAt'> {
    openedAt: Dayjs | null;
}
