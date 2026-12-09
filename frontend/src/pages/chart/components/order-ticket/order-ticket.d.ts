import {IPaperAccountName} from '../../models/paper-account.model';
import {IPaperTicket} from '../../chart';

export interface IOrderTicket {
    account: IPaperAccountName;
    ticket: IPaperTicket;            // what it opens with (mounted only while open)
    lotSize: number;                 // units in one lot of the ticket's instrument
    balance: number;                 // for the risk %
    onPlaced: (instrument: string, qty: number) => void;    // remembered for the next ticket / right-click orders
    onClose: () => void;
}
