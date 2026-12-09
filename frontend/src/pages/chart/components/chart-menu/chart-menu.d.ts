import {IPaperOrderType, IPaperSide} from '../../models/paper-account.model';

// Right click on a chart: where, and the price under the pointer.
export interface IChartMenuState {
    x: number;
    y: number;
    price: number;
    market: number | null;          // last close: tells a limit from a stop (null: no bars)
    drawingId?: string;             // clicked on a drawing: its own menu
    indicator?: boolean;            // clicked on an indicator's object (SMT-F box, line): the indicator's menu
}

export interface IChartMenuTrade {
    qty: number;                    // the quick orders' size (the last one used in the ticket)
    disabled: boolean;              // replay chosen but not started: nothing to trade on
    onOrder: (side: IPaperSide, type: IPaperOrderType, price: number) => void;
    onTicket: (side: IPaperSide, price: number) => void;
}

// Right click on a drawing: TradingView's drawing menu instead of the chart's.
export interface IChartMenuDrawing {
    locked: boolean;
    canTrade: boolean;              // long / short position: "Create order"
    onSettings: () => void;
    onTrade: () => void;
    onClone: () => void;
    onLock: () => void;
    onHide: () => void;
    onRemove: () => void;
}

// Right click on an indicator's object on the chart: that indicator's settings, hide, remove.
export interface IChartMenuIndicator {
    name: string;
    favorite: boolean;
    onSettings: () => void;
    onFavorite?: () => void;
    onRefresh?: () => void;
    onHide?: () => void;
    onRemove?: () => void;
}

export interface IChartMenu {
    drawing?: IChartMenuDrawing;
    indicator?: IChartMenuIndicator;
    state: IChartMenuState;
    symbol: string;
    format: (price: number) => string;
    trade?: IChartMenuTrade;        // demo trading on: the order items
    drawings: number;               // drawings on this chart: "Remove N drawings"
    onReset: () => void;            // reset chart view (Alt+R)
    onRemoveDrawings: () => void;
    onChartSettings?: () => void;
    onClose: () => void;
}
