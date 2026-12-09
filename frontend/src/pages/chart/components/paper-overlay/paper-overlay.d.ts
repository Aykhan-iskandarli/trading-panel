import {PaperOrderModel, PaperPositionModel} from '../../models/paper-account.model';
import {IPaperBracket, IPaperOrderEdit} from '../../chart';

// What a chart panel gets to show and edit the demo account's orders / positions of its symbol.
export interface IPanelPaper {
    orders: PaperOrderModel[];
    positions: PaperPositionModel[];
    lotSize: number;
    balance: number;                  // the order size window's "% of balance"
    disabled: boolean;
    onOrderEdit: (order: PaperOrderModel, edit: IPaperOrderEdit) => Promise<void>;
    onPositionEdit: (position: PaperPositionModel, bracket: IPaperBracket) => Promise<void>;
    onCancel: (id: string) => Promise<void>;
    onClose: (id: string) => Promise<void>;
    onAdd: (position: PaperPositionModel) => void;    // more contracts: the ticket, same side
}

// Pixel <-> price / time of the chart the overlay sits on.
export interface IOverlayGeometry {
    y: (price: number) => number | null;
    price: (y: number) => number | null;
    x: (time: number) => number | null;
    plotWidth: () => number;
    round: (price: number) => number;
    format: (price: number) => string;
    market: () => number | null;            // the last close: a dragged order may cross it
    distance: () => number;                 // default SL distance (from the recent bar ranges)
}

// A right-click order not sent yet: shown on the chart with ✓ / ✕, moved and sized there first.
export interface IPaperDraft {
    instrument: string;
    side: 'buy' | 'sell';
    qty: number;
    entry: number;
    tp: number | null;
    sl: number | null;
    time: number;
}

export interface IPaperOverlay {
    paper: IPanelPaper;
    geometry: IOverlayGeometry;
    onQty?: (instrument: string, qty: number) => void;
    draft?: IPaperDraft | null;
    onDraftChange?: (draft: IPaperDraft) => void;
    onDraftSend?: () => void;
    onDraftCancel?: () => void;
}

export type IDragKind = 'entry' | 'tp' | 'sl';

export interface IDrag {
    id: string;
    kind: IDragKind;
    price: number;
    moved: boolean;
}
