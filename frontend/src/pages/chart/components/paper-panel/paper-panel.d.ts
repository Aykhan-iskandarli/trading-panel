import {ITimeZone} from 'store/store';
import PaperAccountModel, {IPaperAccountName, IPaperSide} from '../../models/paper-account.model';

export interface IPaperPanel {
    account: IPaperAccountName;
    data: PaperAccountModel | undefined;
    waiting: boolean;                       // replay account while no replay runs: nothing to trade on
    timeZone: ITimeZone;
    onOrder: (side: IPaperSide) => void;    // open the ticket for the chart's symbol
}

export interface IPriceCell {
    value: number | null;
    onCommit: (value: number | null) => void;
    clearable?: boolean;                    // TP / SL may be removed; an order price may not
}
