import {ITimeZone} from 'store/store';
import {IRegisterSync} from '../../helpers/chart-sync';
import {IChartAppearance, IDrawing, IDrawingTool} from '../../helpers/drawings/drawings';
import {IChartRole, IIndicatorSettings, IPanelReplay} from '../../chart';

export interface IPanelDrawings {
    tool: IDrawingTool;
    magnet: boolean;
    hideAll: boolean;
    appearance: IChartAppearance;
    drawings: IDrawing[];
    upsert: (drawing: IDrawing) => void;
    remove: (id: string) => void;
    undo: () => void;
    onToolDone: () => void;        // a drawing was placed (or Esc): back to the cursor
    onFocus: () => void;           // this chart was touched: undo from the toolbar goes here
}

export interface IChartPanel {
    instrumentId: string;
    title: string;
    role: IChartRole;
    tf: string;
    timeZone: ITimeZone;
    registerSync: IRegisterSync;
    indicators?: IIndicatorSettings;   // main panel only: the indicator draws on the main chart
    draw: IPanelDrawings;
    replay: IPanelReplay | null;
    picking: boolean;                  // replay: the next click on the chart chooses the start
    onPick: (t: number) => void;       // replay start: real UTC time right after the clicked candle
}
