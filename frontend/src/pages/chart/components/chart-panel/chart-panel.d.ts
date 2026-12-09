import {ReactNode} from 'react';
import {ITimeZone} from 'store/store';
import {IRegisterSync} from '../../helpers/chart-sync';
import {IChartAppearance, ICursorMode, IDrawing, IDrawingTool} from '../../helpers/drawings/drawings';
import {IChartRole, IIndicatorSettings, IPanelReplay, IPaperOrderRequest, IPaperTicket} from '../../chart';
import {IPanelPaper} from '../paper-overlay/paper-overlay';
import {IPanelSnapshot} from '../../helpers/snapshot';

// Right click on the chart: demo orders at the clicked price.
export interface IPanelTrade {
    qtyFor: (instrument: string) => number;        // size of the quick limit / stop orders
    onQty: (instrument: string, qty: number) => void;   // a size changed on the chart: remembered
    disabled: boolean;
    onOrder: (order: IPaperOrderRequest) => void;  // placed at once
    onTicket: (ticket: IPaperTicket) => void;      // the full ticket, prefilled
    onHideButtons: () => void;                     // BUY / SELL right-click › Hide
    onTradingSettings: () => void;                 // BUY / SELL right-click › Settings
}

export interface IPanelDrawings {
    tool: IDrawingTool;
    magnet: boolean;
    hideAll: boolean;
    cursorMode: ICursorMode;
    lockAll: boolean;
    stayInDrawing: boolean;
    appearance: IChartAppearance;
    drawings: IDrawing[];
    upsert: (drawing: IDrawing) => void;
    remove: (id: string) => void;
    undo: () => void;
    preview: (drawing: IDrawing) => void;                        // Settings window: on screen only
    commitEdit: (original: IDrawing, drawing: IDrawing) => void; // Settings OK: save, one undo step
    onToolDone: () => void;        // a drawing was placed (or Esc): back to the cursor
    onFocus: () => void;           // this chart was touched: undo from the toolbar goes here
    onTrade?: (drawing: IDrawing) => void;   // long / short drawing -> order ticket with its levels
}

export interface IChartPanel {
    instrumentId: string;
    title: string;
    sourceName: string;            // where the candles come from: 'OANDA' | 'Binance' | 'CME'
    hasLive: boolean;              // false: history only (Databento futures), no live feed
    role: IChartRole;
    tf: string;
    timeZone: ITimeZone;
    registerSync: IRegisterSync;
    indicators?: IIndicatorSettings;   // main panel only: the indicator draws on the main chart
    draw: IPanelDrawings;
    replay: IPanelReplay | null;
    picking: boolean;                  // replay: the next click on the chart chooses the start
    onPick: (t: number) => void;       // replay start: real UTC time right after the clicked candle
    paper?: IPanelPaper;               // demo account: its orders / positions of this symbol, editable on the chart
    trade?: IPanelTrade;
    snapshotKey?: string;
    onIndicatorSettings?: () => void;   // right click on the indicator's objects (an SMT-F box, a line): its own menu
    onIndicatorHide?: () => void;
    onIndicatorFavorite?: () => void;
    indicatorFavorite?: boolean;
    onIndicatorRefresh?: () => void;
    onIndicatorRemove?: () => void;
    indicatorLegend?: ReactNode;   // main panel: the indicator line under the legend
    onTechnicalSettings?: (id: string) => void;   // a built-in indicator's gear
    onChartSettings?: () => void;
    onSymbolClick?: () => void;         // the legend's symbol: change this chart's symbol (TradingView)
    onSnapshotRegister?: (key: string, take: (() => IPanelSnapshot | null) | null) => void;
}
