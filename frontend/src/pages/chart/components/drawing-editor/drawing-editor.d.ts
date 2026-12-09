import {IDrawing} from '../../helpers/drawings/drawings';

export interface IDrawingEditor {
    drawing: IDrawing;
    onChange: (drawing: IDrawing) => void;
    onRemove: (id: string) => void;
    onSettings: (id: string) => void;    // the gear: TradingView's Settings window
    onTrade?: (drawing: IDrawing) => void;   // long / short: open the demo order ticket with these levels
}
